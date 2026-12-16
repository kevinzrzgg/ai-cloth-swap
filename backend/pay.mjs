// Payments on Waffo (@waffo/pancake-ts). One store per site (WAFFO_STORE_ID var); the
// products live in it, tagged shipsite_project_id + shipsite_tier_id, and the checkout
// charges them by that tag. The preview runs the test merchant credentials
// (PAYMENT_TEST_MERCHANT_ID / PAYMENT_TEST_PRIVATE_KEY, Environment.Test) and charges
// test money; production runs the live PAYMENT_* credentials (Environment.Prod) — the
// keys are picked by the environment the Worker runs in, never by which are present.
// Waffo signs every webhook with its own per-environment key pair, which the SDK
// carries built in, so webhook verification needs no stored secret.
import { WaffoPancake, Environment, CouponDiscountType, CouponDuration, verifyWebhook } from "@waffo/pancake-ts";
import { json, error, nowIso } from "./api.mjs";
import { sessionOf } from "./auth.mjs";

// The approved pricing contract (content/pricing.json): Pro $7/mo · $70/yr, Studio
// $19/mo · $190/yr, credit pack $3.99 once; Pro's first month is $2 for new customers.
const TIERS = {
  pro: { id: "pro", name: "Pro", priceUsd: 7, period: "month", perMonth: 20, unit: "cloud swaps", kind: "subscription", intro: { priceUsd: 2, note: "first month for first-time customers" } },
  "pro-annual": { id: "pro-annual", name: "Pro annual", priceUsd: 70, period: "year", perMonth: 20, unit: "cloud swaps", kind: "subscription" },
  studio: { id: "studio", name: "Studio", priceUsd: 19, period: "month", perMonth: 60, unit: "cloud swaps", kind: "subscription" },
  "studio-annual": { id: "studio-annual", name: "Studio annual", priceUsd: 190, period: "year", perMonth: 60, unit: "cloud swaps", kind: "subscription" },
  pack: { id: "pack", name: "Credit pack", priceUsd: 3.99, period: "once", perPack: 5, unit: "cloud swaps", kind: "onetime" },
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
    subscriptionProducts { id name status metadata prices }
    onetimeProducts { id name status metadata prices }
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

// Pro's intro: $2 for the first month, renewed at $7 — Waffo's own way is a coupon for
// one billing cycle, restricted to a customer's first purchase, applied locked to the
// checkout session. Made once per environment (test on the preview, live in production)
// with an idempotency key; an already-made coupon answers the same id.
// $7 first month charged as $2, off the Pro product only.
const INTRO_OFF = "5.00";
const INTRO_CODE = "PRO-FIRST-MONTH-2";
let introCouponCache = null;
async function introCouponOf(env, productId) {
  if (!TIERS.pro.intro) return null;
  const cfg = payEnv(env);
  if (!cfg) return null;
  const key = `${cfg.merchantId}:${cfg.environment}`;
  if (introCouponCache && introCouponCache.key === key) return introCouponCache.code;
  const client = clientOf(env);
  try {
    const coupon = await client.coupons.create(
      {
        storeId: env.WAFFO_STORE_ID,
        name: "AI Cloth Swap — Pro first month $2",
        discount: { type: CouponDiscountType.FixedAmount, amountOff: { USD: INTRO_OFF } },
        duration: CouponDuration.Once,
        productIds: productId ? [productId] : undefined,
        // First-time customers only: the checkout applies the promotion code, whose
        // per-customer limit is one, so a buyer who cancels cannot get it again.
        promotionCodes: [{ code: INTRO_CODE, restrictions: { perCustomerLimit: 1 } }],
      },
      { idempotencyKey: `shipsite-pro-intro-${env.SHIPSITE_PROJECT_ID ?? "site"}` },
    );
    if (coupon?.id) {
      introCouponCache = { key, code: INTRO_CODE };
      return INTRO_CODE;
    }
  } catch (thrown) {
    console.error(`shipsite-intro-coupon ${String(thrown?.message ?? thrown).slice(0, 200)}`);
  }
  return null;
}

export function plans() {
  return {
    project: null,
    free: { id: "free", name: "Free", price: 0, perMonth: null, unit: "in-browser swaps", note: "Free in-browser swaps, no account" },
    // Every tier the Worker enforces, with the numbers its limits come from (QA measures
    // each entitlement from this map): cloud swaps a month for the subscriptions, a
    // one-off credit total for the pack.
    plans: {
      free: { name: "Free", price: 0, period: "none", limits: { in_browser_swaps_per_month: null, max_image_bytes: 15 * 1024 * 1024 } },
      pro: { name: "Pro", price: 7, period: "month", limits: { metered_units_per_month: 20 } },
      "pro-annual": { name: "Pro annual", price: 70, period: "year", limits: { metered_units_per_month: 20 } },
      studio: { name: "Studio", price: 19, period: "month", limits: { metered_units_per_month: 60 } },
      "studio-annual": { name: "Studio annual", price: 190, period: "year", limits: { metered_units_per_month: 60 } },
      pack: { name: "Credit pack", price: 3.99, period: "once", limits: { metered_units_total: 5 } },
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
    const p = plans();
    p.salesOpen = salesOpen(env);
    p.project = env.SHIPSITE_PROJECT_ID ?? null;
    const session = await sessionOf(request, env);
    if (session) {
      const account = await accountOf(env, session.email);
      p.current = account?.tier_id ? { tierId: account.tier_id, status: account.status, periodEnd: account.period_end ?? null } : { tierId: "free" };
    }
    return json(p);
  }
  if (pathname === "/api/pay/checkout" && method === "GET") {
    if (!salesOpen(env)) return error(403, "sales_paused", "Paid plans are not on sale yet.");
    const tier = url.searchParams.get("plan");
    const tierInfo = tier && TIERS[tier];
    if (!tierInfo) return error(400, "unknown_plan", "That plan does not exist.");
    const session = await sessionOf(request, env);
    if (!session) {
      // The account gate: a browser opening the link is sent to sign in and comes back
      // to this same checkout; a script calling it gets the 401 JSON.
      const back = new URL("/api/pay/checkout", url.origin);
      back.search = url.search;
      if (wantsHtml(request)) {
        return new Response(null, { status: 302, headers: { Location: `/api/auth/google/start?returnTo=${encodeURIComponent(back.href)}` } });
      }
      return error(401, "sign_in_required", "Sign in before paying.");
    }
    const products = await productsOf(env);
    const productId = products?.[tier];
    if (!productId) return error(503, "payment_not_connected", "Payment is not connected yet.");
    const client = clientOf(env);
    const back = url.searchParams.get("back");
    const backPath = back && back.startsWith("/") && !back.startsWith("//") ? back : "/pricing/";
    const params = {
      productId,
      currency: "USD",
      buyerEmail: session.email,
      successUrl: new URL(`/api/pay/return?tier=${encodeURIComponent(tier)}&back=${encodeURIComponent(backPath)}`, url.origin).href,
      metadata: {
        shipsite_project_id: env.SHIPSITE_PROJECT_ID ?? "",
        shipsite_tier_id: tier,
        shipsite_account_email: session.email,
      },
      orderMerchantExternalId: `shipsite:${session.email}`.slice(0, 128),
      // The buyer identity the billing portal later reads this order's plan under.
      buyerIdentity: session.email,
    };
    if (tierInfo.intro) {
      const promoCode = await introCouponOf(env, productId);
      if (promoCode) params.promotionCode = promoCode;
    }
    const checkout = await client.checkout.authenticated.create(params);
    if (!checkout?.checkoutUrl) return error(502, "checkout_failed", "The payment page could not be opened.");
    return new Response(null, { status: 303, headers: { Location: checkout.checkoutUrl } });
  }
  if (pathname === "/api/pay/return" && method === "GET") {
    // The buyer comes back from the hosted checkout; the webhook grants the plan. The
    // visitor lands back on the page they started from, with ?checkout=success.
    const back = url.searchParams.get("back");
    const backPath = back && back.startsWith("/") && !back.startsWith("//") ? back : "/pricing/";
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
      if (paid) {
        await grantAccount(env, data.orderId, data.buyerEmail ?? meta.shipsite_account_email ?? "", tier, "active", new Date(Date.now() + (annual ? 365 : 31) * 86400000).toISOString());
      } else if (ended) {
        await grantAccount(env, data.orderId, data.buyerEmail ?? meta.shipsite_account_email ?? "", tier, "cancelled", null);
      }
    }
    console.log(`shipsite-payment ${JSON.stringify({ type, tier, amount_usd: amountUsd ?? null, project: env.SHIPSITE_PROJECT_ID ?? null })}`);
    return json({ received: true });
  }
  return error(404, "not_found", "No such API route.");
}
