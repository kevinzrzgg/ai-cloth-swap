// Payments on Waffo (@waffo/pancake-ts). One store per site (WAFFO_STORE_ID var); the
// products live in it, tagged shipsite_project_id + shipsite_tier_id, and the checkout
// charges them by that tag. The preview runs the test merchant credentials
// (PAYMENT_TEST_MERCHANT_ID / PAYMENT_TEST_PRIVATE_KEY, Environment.Test) and charges
// test money; production runs the live PAYMENT_* credentials (Environment.Prod) — the
// keys are picked by the environment the Worker runs in, never by which are present.
// Waffo signs every webhook with its own per-environment key pair, which the SDK
// carries built in, so webhook verification needs no stored secret.
import { WaffoPancake, Environment, verifyWebhook } from "@waffo/pancake-ts";
import { json, error, newId, nowIso } from "./api.mjs";
import { sessionOf } from "./auth.mjs";
import { allowanceOf } from "./cloud-swap.mjs";

// Funnel measurement and recovery (conversion steps 7–8). Every checkout open,
// error and sign-in request is recorded as an event, and every checkout session is
// persisted in shipsite_checkouts under a unique merchant reference before the
// redirect, so an expired unpaid checkout can be identified — and reminded once,
// only with the buyer's explicit consent, never on unverified evidence. Sending
// itself stays unwired until the owner's email key exists (backend/site.mjs).
const track = async (env, name, path, props) => {
  if (!env.DB) return;
  try {
    await env.DB.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(newId("evt_"), String(name).slice(0, 64), String(path).slice(0, 300), JSON.stringify(props ?? {}), nowIso(), "")
      .run();
  } catch (thrown) {
    console.error(`shipsite-pay-track ${String(thrown?.message ?? thrown).slice(0, 200)}`);
  }
};
const digestOf = async (text) => {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(text)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
};

// The owner's pricing contract (pricing.md, the owner's five decisions 2026-12-30):
// Pro $9/mo with a first-month intro at $3.99, Pro annual $70/yr, Studio $29/mo with
// 450 swaps, 30-day result retention, a priority queue and a commercial use licence
// (the owner delegated the design: pricing.md), Studio annual $290/yr, credit pack
// $2.99 once for 65 swaps.
const TIERS = {
  pro: { id: "pro", name: "Pro", priceUsd: 9, period: "month", perMonth: 270, unit: "cloud swaps", kind: "subscription", intro: { priceUsd: 3.99, couponCode: "PROINTRO" } },
  "pro-annual": { id: "pro-annual", name: "Pro annual", priceUsd: 70, period: "year", perMonth: 270, unit: "cloud swaps", kind: "subscription" },
  studio: { id: "studio", name: "Studio", priceUsd: 29, period: "month", perMonth: 450, unit: "cloud swaps", kind: "subscription", keepDays: 30, priorityQueue: true, commercialUse: true },
  "studio-annual": { id: "studio-annual", name: "Studio annual", priceUsd: 290, period: "year", perMonth: 450, unit: "cloud swaps", kind: "subscription", keepDays: 30, priorityQueue: true, commercialUse: true },
  pack: { id: "pack", name: "Credit pack", priceUsd: 2.99, period: "once", perPack: 65, unit: "cloud swaps", kind: "onetime" },
};

// Pro's first-month intro is made Waffo's own way: a coupon for one billing period
// (duration Once) attached to the Pro product, applied to the checkout only when the
// customer has never paid, so a buyer who cancels does not get it again.
const introCouponOf = async (env, client, intro) => {
  if (env.WAFFO_PRO_INTRO_COUPON_ID) return env.WAFFO_PRO_INTRO_COUPON_ID;
  try {
    const data = await gql(client, `query($store: String!) { store(id: $store) { coupons { id code status } } }`, { store: env.WAFFO_STORE_ID });
    return (data.store?.coupons ?? []).find((c) => c.code === intro.couponCode && c.status === "active")?.id ?? null;
  } catch (thrown) {
    console.error(`shipsite-pay-intro-coupon ${String(thrown?.message ?? thrown).slice(0, 200)}`);
    return null;
  }
};

const salesOpen = (env) => env.SHIPSITE_PUBLIC_SALES !== "false";

function payEnv(env) {
  const preview = env.SHIPSITE_ENVIRONMENT === "preview";
  const merchantId = preview ? env.PAYMENT_TEST_MERCHANT_ID : env.PAYMENT_MERCHANT_ID;
  const privateKey = preview ? env.PAYMENT_TEST_PRIVATE_KEY : env.PAYMENT_PRIVATE_KEY;
  if (!merchantId || !privateKey) return null;
  return {
    merchantId,
    privateKey: String(privateKey).replace(/\\n/g, "\n").trim(),
    environment: preview ? Environment.Test : Environment.Prod,
    mode: preview ? "test" : "live",
  };
}

const clients = new Map();
function clientOf(env) {
  const cfg = payEnv(env);
  if (!cfg) {
    const e = new Error("payment_not_connected");
    e.code = "payment_not_connected";
    throw e;
  }
  const key = `${cfg.merchantId}:${cfg.environment}`;
  if (!clients.has(key)) {
    clients.set(key, new WaffoPancake({ merchantId: cfg.merchantId, privateKey: cfg.privateKey, environment: cfg.environment }));
  }
  return clients.get(key);
}

async function gql(client, query, variables) {
  const res = await client.graphql.query({ query, variables: variables ?? {} });
  const errors = res?.errors;
  if (Array.isArray(errors) && errors.length) throw new Error(String(errors[0]?.message ?? "waffo_graphql_error"));
  const data = res && typeof res === "object" && "data" in res ? res.data : res;
  if (!data) throw new Error("waffo_graphql_empty");
  return data;
}

// Products of this site, keyed by their shipsite_tier_id tag. Looked up from the store
// by tag (a product made before carries the same tags), cached for a minute.
const PRODUCT_QUERY = `query($store: String!) {
  store(id: $store) {
    id
    subscriptionProducts { id name status metadata }
    onetimeProducts { id name status metadata }
  }
}`;
const PRODUCT_TTL = 60000;
let productCache = null;
const safeJson = (text) => { try { return JSON.parse(text); } catch { return {}; } };

async function productsOf(env) {
  const storeId = env.WAFFO_STORE_ID;
  const cfg = payEnv(env);
  if (!storeId || !cfg) return null;
  const key = `${cfg.merchantId}:${storeId}`;
  if (productCache && productCache.key === key && Date.now() - productCache.at < PRODUCT_TTL) return productCache.map;
  const client = clientOf(env);
  const data = await gql(client, PRODUCT_QUERY, { store: storeId });
  const store = data.store ?? {};
  const map = {};
  for (const product of [...(store.subscriptionProducts ?? []), ...(store.onetimeProducts ?? [])]) {
    const meta = typeof product?.metadata === "string" ? safeJson(product.metadata) : product?.metadata ?? {};
    // Only active products are charged with: an archived duplicate must never answer a tier.
    if (product.status === "active" && meta.shipsite_project_id === env.SHIPSITE_PROJECT_ID && meta.shipsite_tier_id && !map[meta.shipsite_tier_id]) {
      map[meta.shipsite_tier_id] = product.id;
    }
  }
  productCache = { key, at: Date.now(), map };
  return map;
}

// The Pro first-month intro is made the platform's own way: the PROINTRO coupon
// (one billing period, first-time customers only) attached to the Pro product —
// never a manual discount on the product itself (pricing.md).

export function plans() {
  return {
    project: null,
    free: { id: "free", name: "Free", price: 0, perMonth: null, unit: "in-browser swaps", note: "Free in-browser swaps, no account" },
    // Every tier the Worker enforces, with the numbers its limits come from (QA measures
    // each entitlement from this map): cloud swaps a month for the subscriptions, a
    // one-off credit total for the pack.
    plans: {
      free: { name: "Free", price: 0, period: "none", limits: { in_browser_swaps_per_month: null, max_image_bytes: 15 * 1024 * 1024 } },
      pro: { name: "Pro", price: 9, introPrice: 3.99, period: "month", limits: { metered_units_per_month: 270, result_retention_days: 7 } },
  "pro-annual": { name: "Pro annual", price: 70, period: "year", limits: { metered_units_per_month: 270, result_retention_days: 7 } },
      studio: { name: "Studio", price: 29, period: "month", limits: { metered_units_per_month: 450, result_retention_days: 30, queue: "priority", commercial_use: true } },
      "studio-annual": { name: "Studio annual", price: 290, period: "year", limits: { metered_units_per_month: 450, result_retention_days: 30, queue: "priority", commercial_use: true } },
      pack: { name: "Credit pack", price: 2.99, period: "once", limits: { metered_units_total: 65 } },
    },
    tiers: [
      { ...TIERS.pro, checkout: true },
      { ...TIERS["pro-annual"], checkout: true },
      { ...TIERS.studio, checkout: true },
      { ...TIERS["studio-annual"], checkout: true },
      { ...TIERS.pack, checkout: true },
    ],
    salesOpen: true,
  };
}

function wantsHtml(request) {
  const mode = request.headers.get("Sec-Fetch-Mode") ?? "";
  const accept = request.headers.get("Accept") ?? "";
  return mode === "navigate" || accept.includes("text/html");
}

const accountOf = async (env, email) =>
  env.DB
    ? env.DB.prepare("SELECT tier_id, status, period_end FROM shipsite_accounts WHERE email = ? AND status = 'active' ORDER BY period_end DESC LIMIT 1").bind(email).first()
    : null;

const grantAccount = async (env, orderId, email, tierId, status, periodEnd) => {
  if (!env.DB) return;
  await env.DB.prepare(
    "INSERT INTO shipsite_accounts (customer_id, email, tier_id, status, period_start, period_end) VALUES (?, ?, ?, ?, ?, ?) " +
      "ON CONFLICT(customer_id) DO UPDATE SET email = excluded.email, tier_id = excluded.tier_id, status = excluded.status, period_start = excluded.period_start, period_end = excluded.period_end",
  )
    .bind(orderId, email, tierId, status, nowIso(), periodEnd ?? null)
    .run();
};

export async function handlePayApi(request, env, url, pathname, method) {
  if (pathname === "/api/pay/status" && method === "GET") {
    const cfg = payEnv(env);
    let products = null;
    try {
      products = await productsOf(env);
    } catch (thrown) {
      console.error(`shipsite-status-products ${String(thrown?.message ?? thrown).slice(0, 200)}`);
    }
    return json({ keysBound: Boolean(cfg), mode: cfg?.mode ?? null, salesOpen: salesOpen(env), project: env.SHIPSITE_PROJECT_ID ?? null, products });
  }
  if (pathname === "/api/pay/plan" && method === "GET") {
    // A cookie-free visitor gets only the free plan and its public limits; the
    // paid tiers, the buyer identity and any current grant need a verified session.
    const session = await sessionOf(request, env);
    const p = plans();
    p.salesOpen = salesOpen(env);
    p.project = env.SHIPSITE_PROJECT_ID ?? null;
    if (!session) {
      // Tier prices and quotas are public (the pricing page prints them); only the
      // buyer identity, the current grant and personal usage need a session.
      return json({ project: p.project, salesOpen: p.salesOpen, free: p.free, plans: p.plans, tiers: p.tiers });
    }
    const account = await accountOf(env, session.email);
    p.current = account?.tier_id ? { tierId: account.tier_id, status: account.status, periodEnd: account.period_end ?? null } : { tierId: "free" };
    // The contract's allowance fields (backend-contract.md): tier, metered_units_per_month,
    // used and pack_credits for the signed-in buyer, computed the same way the cloud lane meters.
    const allowance = await allowanceOf(env, session.email);
    p.tier = account?.tier_id ?? "free";
    p.metered_units_per_month = allowance.limit;
    p.used = allowance.used;
    p.pack_credits = allowance.remaining;
    return json(p);
  }
  if (pathname === "/api/pay/checkout" && method === "GET") {
    const fail = (status, code, message) =>
      track(env, "checkout_error", "/api/pay/checkout", { code, plan: tier ?? null }).then(() => error(status, code, message));
    if (!salesOpen(env)) return fail(403, "sales_paused", "Paid plans are not on sale yet.");
    const tier = url.searchParams.get("plan");
    const tierInfo = tier && TIERS[tier];
    if (!tierInfo) return fail(400, "unknown_plan", "That plan does not exist.");
    const session = await sessionOf(request, env);
    if (!session) {
      // The account gate: a browser opening the link is sent to sign in and comes back
      // to this same checkout, so the buy click goes straight to the payment page once
      // signed in; a script calling it gets the 401 JSON. Every sign-in request is counted.
      const back = new URL("/api/pay/checkout", url.origin);
      back.search = url.search;
      await track(env, "checkout_signin", "/api/pay/checkout", { plan: tier });
      if (wantsHtml(request)) {
        return new Response(null, { status: 302, headers: { Location: `/api/auth/google/start?returnTo=${encodeURIComponent(back.href)}` } });
      }
      return error(401, "sign_in_required", "Sign in before paying.");
    }
    const products = await productsOf(env);
    const productId = products?.[tier];
    if (!productId) return fail(503, "payment_not_connected", "Payment is not connected yet.");
    const client = clientOf(env);
    const back = url.searchParams.get("back");
    const backPath = back && back.startsWith("/") && !back.startsWith("//") ? back : "/#tool";
    // A unique merchant reference for this exact checkout, persisted before the
    // redirect: the signed webhook binds the payment back to this row, and an expired
    // unpaid row is an identified abandoned checkout (conversion step 8).
    const checkoutId = newId("chk_");
    const reference = `shipsite:${checkoutId.slice(4)}`.slice(0, 128);
    if (env.DB) {
      try {
        await env.DB.prepare("INSERT INTO shipsite_checkouts (id, reference, email, tier_id, amount_usd, status, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?)")
          .bind(checkoutId, reference, session.email, tier, String(tierInfo.priceUsd), nowIso())
          .run();
      } catch (thrown) {
        console.error(`shipsite-pay-checkout-row ${String(thrown?.message ?? thrown).slice(0, 200)}`);
      }
    }
    // Pro's first-month intro rides on the checkout as the store's PROINTRO coupon
    // (one billing period off), applied only when this buyer has never completed a
    // purchase here, so a buyer who cancels does not get it again. The gate needs the
    // checkout store: without a database the coupon is withheld, never over-applied.
    let couponId = null;
    if (tier === "pro" && env.DB) {
      try {
        const paidBefore = await env.DB
          .prepare("SELECT 1 FROM shipsite_checkouts WHERE email = ? AND status = 'completed' LIMIT 1")
          .bind(session.email).first();
        if (!paidBefore) couponId = await introCouponOf(env, client, TIERS.pro.intro);
      } catch (thrown) {
        console.error(`shipsite-pay-intro-gate ${String(thrown?.message ?? thrown).slice(0, 200)}`);
      }
    }
    const params = {
      productId,
      ...(couponId ? { couponId } : {}),
      currency: "USD",
      buyerEmail: session.email,
      successUrl: new URL(`/api/pay/return?tier=${encodeURIComponent(tier)}&back=${encodeURIComponent(backPath)}`, url.origin).href,
      metadata: {
        shipsite_project_id: env.SHIPSITE_PROJECT_ID ?? "",
        shipsite_tier_id: tier,
        shipsite_account_email: session.email,
      },
      orderMerchantExternalId: reference,
      // The buyer identity the billing portal later reads this order's plan under.
      buyerIdentity: session.email,
    };
    const checkout = await client.checkout.authenticated.create(params).catch((thrown) => {
      console.error(`shipsite-pay-checkout-create ${String(thrown?.message ?? thrown).slice(0, 200)}`);
      return null;
    });
    if (!checkout?.checkoutUrl) return fail(502, "checkout_failed", "The payment page could not be opened.");
    // The hosted payment page opened — the funnel step between the buy click and the
    // payment that was invisible before. The order digest keeps the webhook's purchase
    // event joinable to this open.
    await track(env, "checkout_open", "/api/pay/checkout", { plan: tier, ref: await digestOf(reference) });
    return new Response(null, { status: 303, headers: { Location: checkout.checkoutUrl } });
  }
  if (pathname === "/api/pay/return" && method === "GET") {
    // The buyer comes back from the hosted checkout; the webhook grants the plan. The
    // visitor lands back on the page they started from, with ?checkout=success.
    const back = url.searchParams.get("back");
    const backPath = back && back.startsWith("/") && !back.startsWith("//") ? back : "/#tool";
    const joiner = backPath.includes("?") ? "&" : "?";
    return new Response(null, { status: 303, headers: { Location: `${backPath}${joiner}checkout=success` } });
  }
  if (pathname === "/api/pay/portal" && method === "GET") {
    const cfg = payEnv(env);
    if (!cfg) return error(503, "payment_not_connected", "Payment is not connected yet.");
    const session = await sessionOf(request, env);
    if (!session) {
      const back = new URL("/api/pay/portal", url.origin).href;
      if (wantsHtml(request)) {
        return new Response(null, { status: 302, headers: { Location: `/api/auth/google/start?returnTo=${encodeURIComponent(back)}` } });
      }
      return error(401, "sign_in_required", "Sign in first.");
    }
    const account = await accountOf(env, session.email);
    if (!account?.tier_id) return error(404, "no_subscription", "No active subscription found.");
    const client = clientOf(env);
    const portal = await client.auth.createCustomerPortalLink({
      storeId: env.WAFFO_STORE_ID,
      // The same buyer identity the checkout session carried, so the portal
      // shows the orders placed under it.
      buyerIdentity: session.email,
    });
    if (!portal?.portalUrl) return error(502, "portal_failed", "The billing portal could not be opened.");
    return new Response(null, { status: 303, headers: { Location: portal.portalUrl } });
  }
  if (pathname === "/api/pay/webhook" && method === "POST") {
    // The posted body is not trusted: Waffo signs every webhook (X-Waffo-Signature,
    // t=…,v1=…) with its own per-environment key pair, which the SDK verifies with
    // node:crypto before anything is read.
    const raw = await request.text();
    const signature = request.headers.get("X-Waffo-Signature") ?? request.headers.get("x-waffo-signature") ?? "";
    let event;
    try {
      event = verifyWebhook(raw, signature);
    } catch {
      return error(400, "bad_signature", "The webhook signature did not verify.");
    }
    const type = String(event?.eventType ?? event?.type ?? "");
    const data = event?.data ?? {};
    const meta = data.orderMetadata ?? {};
    const tier = TIERS[meta.shipsite_tier_id] ? meta.shipsite_tier_id : null;
    const mine = !meta.shipsite_project_id || meta.shipsite_project_id === env.SHIPSITE_PROJECT_ID;
    const amountUsd = [data.chargedAmount, data.amount, data.total].find((v) => typeof v === "string" && v !== "" && Number.isFinite(Number(v)));
    if (env.DB && mine && tier && data.orderId) {
      const annual = tier.endsWith("-annual");
      const paid = type === "order.completed" || type === "subscription.activated" || type === "subscription.payment_succeeded" || type === "subscription.renewed";
      const ended = type.startsWith("refund.") || type === "subscription.deactivated" || type === "subscription.canceled";
      const email = String(data.buyerEmail ?? meta.shipsite_account_email ?? "");
      const reference = String(data.orderMerchantExternalId ?? "").slice(0, 128);
      const orderDigest = await digestOf(`${env.SHIPSITE_ENVIRONMENT ?? ""}:${data.orderId}`);
      // Bind the signed webhook back to the exact checkout row this session opened:
      // first by its unique merchant reference, then — Waffo metadata does not always
      // survive — by the buyer's newest still-open checkout of the same tier, matched
      // on the verified buyer email, never the last pending row of anyone.
      const bindCheckout = async (status) => {
        if (reference) {
          const byRef = await env.DB.prepare("UPDATE shipsite_checkouts SET status = ?, completed_at = ?, order_id = ? WHERE reference = ? AND status = 'pending' RETURNING id")
            .bind(status, nowIso(), String(data.orderId), reference).first();
          if (byRef?.id) return byRef.id;
        }
        if (!email) return null;
        const byBuyer = await env.DB
          .prepare("UPDATE shipsite_checkouts SET status = ?, completed_at = ?, order_id = ? WHERE id = (SELECT id FROM shipsite_checkouts WHERE status = 'pending' AND tier_id = ? AND email = ? ORDER BY created_at DESC LIMIT 1) RETURNING id")
          .bind(status, nowIso(), String(data.orderId), tier, email).first();
        return byBuyer?.id ?? null;
      };
      if (paid) {
        await grantAccount(env, data.orderId, email, tier, "active", new Date(Date.now() + (annual ? 365 : 31) * 86400000).toISOString());
        const checkoutId = await bindCheckout("completed");
        // Retries of the same provider order are deduplicated by order digest, so the
        // funnel counts one payment once (the same order digest as checkout_open).
        const seen = await env.DB.prepare("SELECT id FROM shipsite_events WHERE name = 'purchase' AND json_extract(props, '$.order') = ? LIMIT 1").bind(orderDigest).first();
        if (!seen) await track(env, "purchase", "/api/pay/webhook", { provider: "waffo", tier, amount_usd: amountUsd ?? null, order: orderDigest, checkout: checkoutId });
      } else if (ended) {
        await grantAccount(env, data.orderId, email, tier, "cancelled", null);
        const checkoutId = await bindCheckout("cancelled");
        const seen = await env.DB.prepare("SELECT id FROM shipsite_events WHERE name = 'refund' AND json_extract(props, '$.order') = ? LIMIT 1").bind(orderDigest).first();
        if (!seen) await track(env, "refund", "/api/pay/webhook", { provider: "waffo", tier, amount_usd: amountUsd ?? null, order: orderDigest, checkout: checkoutId });
      }
    }
    console.log(`shipsite-payment ${JSON.stringify({ type, tier, amount_usd: amountUsd ?? null, project: env.SHIPSITE_PROJECT_ID ?? null })}`);
    return json({ received: true });
  }
  // Recovery (conversion step 8), identification only: the counts name the expired
  // unpaid checkouts the funnel could not see before. They are aggregate — no buyer
  // email is exposed — and a reminder can ever go out only once per checkout
  // (reminder_sent_at), only after the buyer's explicit consent
  // (POST /api/pay/remind), and never while the sending service itself is unwired
  // (backend/site.mjs): on unverified evidence, nobody is contacted.
  if (pathname === "/api/pay/remind" && method === "POST") {
    if (!env.DB) return error(503, "database_not_connected", "The checkout store is not connected.");
    const session = await sessionOf(request, env);
    if (!session) return error(401, "sign_in_required", "Sign in first.");
    const row = await env.DB
      .prepare("UPDATE shipsite_checkouts SET reminder_consent = 1 WHERE id = (SELECT id FROM shipsite_checkouts WHERE email = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1) RETURNING id")
      .bind(session.email).first();
    if (!row?.id) return error(404, "no_pending_checkout", "There is no unfinished checkout to be reminded about.");
    return json({ ok: true, consent: "recorded", checkoutId: row.id }, 201);
  }
  if (pathname === "/api/pay/abandoned" && method === "GET") {
    const headers = { "Cache-Control": "public, max-age=60" };
    if (!env.DB) return json({ expiredUnpaid: 0, awaitingReminder: 0, reminded: 0, windowHours: 24 }, 200, headers);
    const cutoff = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const row = await env.DB
      .prepare(
        "SELECT " +
          "SUM(CASE WHEN status = 'pending' AND created_at <= ? THEN 1 ELSE 0 END) AS expiredUnpaid, " +
          "SUM(CASE WHEN status = 'pending' AND created_at <= ? AND reminder_consent = 1 AND reminder_sent_at IS NULL THEN 1 ELSE 0 END) AS awaitingReminder, " +
          "SUM(CASE WHEN reminder_sent_at IS NOT NULL THEN 1 ELSE 0 END) AS reminded " +
          "FROM shipsite_checkouts",
      )
      .bind(cutoff, cutoff)
      .first();
    return json(
      { expiredUnpaid: row?.expiredUnpaid ?? 0, awaitingReminder: row?.awaitingReminder ?? 0, reminded: row?.reminded ?? 0, windowHours: 24 },
      200,
      headers,
    );
  }
  return error(404, "not_found", "No such API route.");
}
