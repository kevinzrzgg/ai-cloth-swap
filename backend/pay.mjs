// Payments on Waffo (PAYMENT_PROVIDER=waffo): hosted checkout, billing portal and signed
// webhooks through @waffo/pancake-ts. The store, its products and prices were created in the
// owner's Waffo account from the approved pricing contract; each product carries
// shipsite_tier_id / shipsite_project_id metadata, which is how a webhook names its tier.
// The preview Worker (SHIPSITE_ENVIRONMENT=preview) charges the PAYMENT_TEST_* keys in test
// mode; the production Worker charges the live PAYMENT_* keys — chosen by the environment
// variable, never by which key happens to be present. Sales are open unless
// SHIPSITE_PUBLIC_SALES is "false" (release_authority.public_sales in the contract).
import { WaffoPancake, verifyWebhook } from "@waffo/pancake-ts";
import { json, error, newId, nowIso } from "./api.mjs";
import { sessionOf } from "./auth.mjs";

const STORE_ID = "STO_0vGeUSphCC08EMy1eUyIqO"; // mirrored in wrangler.toml as WAFFO_STORE_ID
const PRODUCTS = {
  pro: "PROD_4sDgWlTjq13Cu7pzacIdY6", // $7 / month
  "pro-annual": "PROD_00yZRFSnrIgOMXISQ1e9qR", // $70 / year (two months free)
  studio: "PROD_494xmeEjhb4mJsBPymn9v4", // $19 / month
  "studio-annual": "PROD_0fyf1tuhbApDjA6zEOkoFt", // $190 / year (two months free)
  pack: "PROD_0yZfSrd6qKcTsuQsv67RKZ", // $3.99 once, 5 cloud swaps
};
// Pro's first month at $2, then $7/month (first_period_price in the contract). Waffo coupons
// carry no first-time flag, so the checkout applies the coupon only when the email has never
// had a purchase or plan granted here.
const INTRO_COUPONS = { test: "CPN_0StwuH3tB5g5c2ZCLWmrS5", live: "CPN_4LiCFfdRnuMHkfQQvwJzyq" };
const INTRO = { appliesTo: "pro", priceUsd: 2, regularUsd: 7, firstPurchaseOnly: true, note: "$2 for your first month, then $7/month" };

const LIMITS = { pro: 20, "pro-annual": 20, studio: 80, "studio-annual": 80, pack: 5 };
const TIERS = [
  { id: "pro", name: "Pro", period: "month", priceUsd: 7, cloudSwaps: 20, batch: 4, keepDays: 30 },
  { id: "pro-annual", name: "Pro yearly", period: "year", priceUsd: 70, cloudSwaps: 20, batch: 4, keepDays: 30 },
  { id: "studio", name: "Studio", period: "month", priceUsd: 19, cloudSwaps: 80, batch: 8, keepDays: 30 },
  { id: "studio-annual", name: "Studio yearly", period: "year", priceUsd: 190, cloudSwaps: 80, batch: 8, keepDays: 30 },
  { id: "pack", name: "Credit pack", period: "once", priceUsd: 3.99, cloudSwaps: 5, batch: 1, keepDays: 30, neverExpires: true },
];
const FREE = { id: "free", name: "Free", period: null, priceUsd: 0, cloudSwaps: 0, batch: 1, keepDays: 7 };

const storeId = (env) => env.WAFFO_STORE_ID || STORE_ID;
const salesOpen = (env) => env.SHIPSITE_PUBLIC_SALES !== "false";

// Which keys this environment charges with.
function keysOf(env) {
  const preview = env.SHIPSITE_ENVIRONMENT === "preview";
  const merchantId = preview ? env.PAYMENT_TEST_MERCHANT_ID : env.PAYMENT_MERCHANT_ID;
  const privateKey = preview ? env.PAYMENT_TEST_PRIVATE_KEY : env.PAYMENT_PRIVATE_KEY;
  return { preview, mode: preview ? "test" : "live", keysBound: Boolean(merchantId && privateKey), couponId: preview ? INTRO_COUPONS.test : INTRO_COUPONS.live, merchantId, privateKey };
}

function clientOf(env) {
  const keys = keysOf(env);
  if (!keys.keysBound) throw Object.assign(new Error("payment_not_connected"), { code: "payment_not_connected" });
  return { ...keys, waffo: new WaffoPancake({ merchantId: keys.merchantId, privateKey: keys.privateKey }) };
}

export function plans() {
  return {
    free: { ...FREE, unit: "in-browser swaps" },
    tiers: TIERS,
    intro: INTRO,
  };
}

// ---- entitlements (shared with the cloud lane) ---------------------------------------------

export async function allowance(env, email) {
  if (!env.DB) return { tier: "free", left: 0, used: 0, limit: 0 };
  const account = await env.DB.prepare("SELECT tier_id FROM shipsite_accounts WHERE email = ? AND status IN ('active','paid','canceling') ORDER BY period_end DESC LIMIT 1").bind(email).first();
  const tier = account?.tier_id ?? "free";
  if (tier === "pack") {
    const row = await env.DB.prepare("SELECT COALESCE(SUM(credits - used), 0) AS left FROM shipsite_pack_credits WHERE email = ?").bind(email).first();
    return { tier, left: Math.max(0, Number(row?.left ?? 0)), used: null, limit: null };
  }
  const since = new Date();
  since.setUTCDate(1);
  since.setUTCHours(0, 0, 0, 0);
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM shipsite_cloud_swaps WHERE customer_id = ? AND status IN ('running','succeeded') AND created_at >= ?").bind(email, since.toISOString()).first();
  const used = row?.n ?? 0;
  const limit = LIMITS[tier] ?? 0;
  return { tier, used, limit, left: Math.max(0, limit - used) };
}

// Called once per successful cloud swap. A plan's month is metered by the swap count itself;
// a pack credit is spent only when no plan credit is left (the contract's spend order).
export async function spendCredit(env, email) {
  if (!env.DB) return;
  const account = await env.DB.prepare("SELECT tier_id FROM shipsite_accounts WHERE email = ? AND status IN ('active','paid','canceling') ORDER BY period_end DESC LIMIT 1").bind(email).first();
  if (account?.tier_id && LIMITS[account.tier_id]) return;
  await env.DB.prepare("UPDATE shipsite_pack_credits SET used = used + 1 WHERE id = (SELECT id FROM shipsite_pack_credits WHERE email = ? AND credits > used ORDER BY created_at LIMIT 1)").bind(email).run();
}

async function hasPaidBefore(env, email) {
  if (!env.DB) return true; // without the meter, never discount
  const plan = await env.DB.prepare("SELECT 1 AS one FROM shipsite_accounts WHERE email = ? LIMIT 1").bind(email).first();
  if (plan) return true;
  const pack = await env.DB.prepare("SELECT 1 AS one FROM shipsite_pack_credits WHERE email = ? LIMIT 1").bind(email).first();
  return Boolean(pack);
}

// ---- granting -------------------------------------------------------------------------------

async function grantSubscription(env, email, tier, status, periodEnd) {
  await env.DB.prepare(
    "INSERT INTO shipsite_accounts (customer_id, email, tier_id, status, period_start, period_end) VALUES (?, ?, ?, ?, ?, ?) " +
      "ON CONFLICT(customer_id) DO UPDATE SET tier_id = excluded.tier_id, status = excluded.status, period_start = excluded.period_start, period_end = excluded.period_end",
  ).bind(email, email, tier, status, nowIso(), periodEnd ?? null).run();
}

async function grantPack(env, email, orderId) {
  await env.DB.prepare(
    "INSERT INTO shipsite_pack_credits (id, email, order_id, credits, used, created_at) VALUES (?, ?, ?, 5, 0, ?) ON CONFLICT(order_id) DO NOTHING",
  ).bind(newId("pk_"), email, orderId, nowIso()).run();
}

// Read an order back from Waffo by id (the signed read proves the event exists on this
// account); used by the return page and by checkout.completed, whose payload identifies the
// order but repeats nothing else.
async function readOrderById(waffo, orderId) {
  const sub = await waffo.graphql
    .query({ query: "query ($id: String!) { subscriptionOrder(id: $id) { id buyerEmail status currentPeriodEnd canceledAt subscriptionProduct { id metadata } } }", variables: { id: orderId } })
    .catch(() => null);
  const s = sub?.data?.subscriptionOrder;
  if (s) return { email: s.buyerEmail, tier: s.subscriptionProduct?.metadata?.shipsite_tier_id ?? null, periodEnd: s.currentPeriodEnd ?? null, canceledAt: s.canceledAt ?? null };
  const one = await waffo.graphql
    .query({ query: "query ($id: String!) { onetimeOrder(id: $id) { id buyerEmail status product { id metadata } } }", variables: { id: orderId } })
    .catch(() => null);
  const o = one?.data?.onetimeOrder;
  if (o) return { email: o.buyerEmail, tier: o.product?.metadata?.shipsite_tier_id ?? null, periodEnd: null, canceledAt: null };
  return null;
}

async function applyOrder(env, order) {
  if (!env.DB || !order?.email || !order?.tier) return false;
  if (order.tier === "pack") {
    await grantPack(env, order.email, order.orderId ?? order.email + ":" + nowIso());
    return true;
  }
  const canceled = order.canceledAt ? new Date(order.canceledAt).getTime() <= Date.now() : false;
  await grantSubscription(env, order.email, order.tier, canceled ? "cancelled" : "active", order.periodEnd);
  return true;
}

// ---- routes ---------------------------------------------------------------------------------

export async function handlePayApi(request, env, url, pathname, method) {
  if (pathname === "/api/pay/status" && method === "GET") {
    const keys = keysOf(env);
    return json({
      keysBound: keys.keysBound,
      mode: keys.keysBound ? keys.mode : null,
      provider: env.PAYMENT_PROVIDER ?? "waffo",
      project: env.SHIPSITE_PROJECT_ID ?? null,
      storeId: storeId(env),
      products: PRODUCTS,
      intro: INTRO,
      salesOpen: salesOpen(env),
    });
  }
  if ((pathname === "/api/pay/plan" || pathname === "/api/pay/plans") && method === "GET") {
    const p = plans();
    p.salesOpen = salesOpen(env);
    p.project = env.SHIPSITE_PROJECT_ID ?? null;
    if (env.DB) {
      const session = await sessionOf(request, env);
      if (session) {
        const account = await env.DB.prepare("SELECT tier_id, status, period_end FROM shipsite_accounts WHERE email = ? AND status IN ('active','paid','canceling') ORDER BY period_end DESC LIMIT 1").bind(session.email).first();
        const pack = await env.DB.prepare("SELECT COALESCE(SUM(credits - used), 0) AS left FROM shipsite_pack_credits WHERE email = ?").bind(session.email).first();
        p.current = account?.tier_id
          ? { tierId: account.tier_id, status: account.status, periodEnd: account.period_end ?? null, packCreditsLeft: Number(pack?.left ?? 0) }
          : { tierId: "free", packCreditsLeft: Number(pack?.left ?? 0) };
      }
    }
    return json(p);
  }
  if (pathname === "/api/pay/checkout" && (method === "GET" || method === "POST")) {
    if (!salesOpen(env)) return error(403, "sales_paused", "Paid plans are not on sale yet.");
    const tier = method === "GET" ? url.searchParams.get("plan") : (await request.json().catch(() => ({})))?.plan;
    const productId = tier && PRODUCTS[tier];
    if (!productId) return error(400, "unknown_plan", "That plan does not exist.");
    const session = await sessionOf(request, env);
    if (!session) {
      // Identity checkpoint: sign in first, then land back on this exact checkout link.
      const start = new URL("/api/auth/google/start", url.origin);
      start.searchParams.set("next", url.pathname + url.search);
      return new Response(null, { status: 302, headers: { Location: start.href } });
    }
    let c;
    try {
      c = clientOf(env);
    } catch {
      return error(503, "payment_not_connected", "Payment is not connected yet.");
    }
    try {
      const params = {
        productId,
        currency: "USD",
        buyerIdentity: session.email,
        buyerEmail: session.email,
        lockBuyerEmail: true,
        successUrl: new URL("/api/pay/return", url.origin).href,
        metadata: { shipsite_project_id: env.SHIPSITE_PROJECT_ID ?? "", shipsite_tier_id: tier, email: session.email },
      };
      if (tier === "pro" && !(await hasPaidBefore(env, session.email))) params.couponId = c.couponId;
      const res = await c.waffo.checkout.authenticated.create(params);
      return json({ url: res.checkoutUrl, sessionId: res.sessionId }, 201);
    } catch (thrown) {
      return error(502, "checkout_failed", String(thrown?.message ?? thrown).slice(0, 240));
    }
  }
  if (pathname === "/api/pay/return" && method === "GET") {
    const orderId = url.searchParams.get("order_id") ?? url.searchParams.get("orderId") ?? url.searchParams.get("session_id") ?? url.searchParams.get("sessionId") ?? "";
    let granted = false;
    if (env.DB && /^ORD_/.test(orderId) && keysOf(env).keysBound) {
      try {
        const c = clientOf(env);
        const order = await readOrderById(c.waffo, orderId);
        granted = await applyOrder(env, order ? { ...order, orderId } : null);
      } catch {
        // The webhook grants if the read-back could not.
      }
    }
    return new Response("<!doctype html><title>AI Cloth Swap</title><p>Payment received. Returning to the pricing page…</p>", {
      status: 303,
      headers: { Location: `/pricing/?paid=${granted ? 1 : 0}`, "Content-Type": "text/html; charset=utf-8" },
    });
  }
  if (pathname === "/api/pay/portal" && (method === "GET" || method === "POST")) {
    const session = await sessionOf(request, env);
    if (!session) return error(401, "sign_in_required", "Sign in first.");
    let c;
    try {
      c = clientOf(env);
    } catch {
      return error(503, "payment_not_connected", "Payment is not connected yet.");
    }
    const account = env.DB
      ? await env.DB.prepare("SELECT tier_id FROM shipsite_accounts WHERE email = ? AND status IN ('active','paid','canceling') ORDER BY period_end DESC LIMIT 1").bind(session.email).first()
      : null;
    if (!account?.tier_id || account.tier_id === "pack") return error(404, "no_subscription", "No active subscription to manage. The credit pack is one-time and needs no portal.");
    const { portalUrl } = await c.waffo.auth.createCustomerPortalLink({ storeId: storeId(env), buyerIdentity: session.email }).catch((thrown) => {
      throw Object.assign(new Error(String(thrown?.message ?? thrown)), { code: "portal_failed" });
    });
    if (!portalUrl) return error(502, "portal_failed", "The billing portal did not open; try again.");
    return json({ url: portalUrl });
  }
  if (pathname === "/api/pay/webhook" && method === "POST") {
    // Verification is local cryptography against Waffo's own public keys and runs before
    // anything else, so a wrong signature is refused even when the keys are not bound.
    const raw = await request.text();
    const signature = request.headers.get("x-waffo-signature") ?? request.headers.get("x-signature") ?? request.headers.get("signature") ?? "";
    let event;
    try {
      event = verifyWebhook(raw, signature || undefined);
    } catch (thrown) {
      return error(400, "bad_signature", String(thrown?.message ?? thrown).slice(0, 160) || "The webhook signature did not verify.");
    }
    const type = String(event?.type ?? "");
    const data = event?.data ?? {};
    const tier = data.productMetadata?.shipsite_tier_id ?? data.metadata?.shipsite_tier_id ?? null;
    const email = data.buyerEmail ?? data.metadata?.email ?? data.orderMerchantExternalId ?? null;
    const amountUsd = data.currency === "USD" && typeof data.amount === "string" && Number.isFinite(Number(data.amount)) ? Number(data.amount) : null;
    if (env.DB) {
      if (type === "checkout.completed" && data.orderId && keysOf(env).keysBound) {
        try {
          const c = clientOf(env);
          const order = await readOrderById(c.waffo, data.orderId);
          await applyOrder(env, order ? { ...order, orderId: data.orderId } : null);
        } catch (thrown) {
          console.log(`shipsite-payment grant-failed ${String(thrown?.message ?? thrown).slice(0, 160)}`);
        }
      } else if (type === "order.completed" && email) {
        if (tier === "pack") await grantPack(env, email, data.orderId ?? data.orderMerchantExternalId ?? email + ":" + (data.paymentId ?? nowIso()));
        else if (tier) await grantSubscription(env, email, tier, "active", null);
      } else if (type.startsWith("subscription.") && email && tier) {
        if (type === "subscription.canceled" || type === "subscription.cancelled") {
          const canceled = data.canceledAt ? new Date(data.canceledAt).getTime() <= Date.now() : false;
          await grantSubscription(env, email, tier, canceled ? "cancelled" : "canceling", data.currentPeriodEnd ?? null);
        } else {
          await grantSubscription(env, email, tier, "active", data.currentPeriodEnd ?? null);
        }
      } else if (type.startsWith("refund.") && email) {
        if (tier === "pack") {
          await env.DB.prepare("UPDATE shipsite_pack_credits SET used = credits WHERE order_id = ?").bind(data.orderId ?? "").run();
        } else if (tier) {
          await grantSubscription(env, email, tier, "cancelled", null);
        }
      }
    }
    console.log(`shipsite-payment ${JSON.stringify({ type, tier, amount_usd: amountUsd, project: env.SHIPSITE_PROJECT_ID ?? null })}`);
    return json({ received: true });
  }
  return error(404, "not_found", "No such API route.");
}
