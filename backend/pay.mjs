// Payments on Stripe. Prices live in the PRICING table below (the approved pricing contract,
// with Studio added at the owner's request);
// the Stripe price ids are read from env by environment so preview charges test keys and
// production live keys. Sales open only when SHIPSITE_PUBLIC_SALES is not "false".
import { json, error, newId, nowIso } from "./api.mjs";
import { sessionOf } from "./auth.mjs";

const TIERS = {
  pro: { id: "pro", name: "Pro", monthly: 7, annual: 70, perMonth: 20, unit: "cloud swaps", interval: "month" },
  studio: { id: "studio", name: "Studio", monthly: 19, annual: 190, perMonth: 60, unit: "cloud swaps", interval: "month" },
  pack: { id: "pack", name: "Credit pack", once: 3.99, perPack: 5, unit: "cloud swaps", interval: "once" },
};

const salesOpen = (env) => env.SHIPSITE_PUBLIC_SALES !== "false";
const secretKey = (env) => (env.SHIPSITE_ENVIRONMENT === "preview" ? env.PAYMENT_TEST_SECRET_KEY : env.PAYMENT_SECRET_KEY);

async function stripe(env, method, path, form) {
  const key = secretKey(env);
  if (!key) throw Object.assign(new Error("payment_not_connected"), { code: "payment_not_connected" });
  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form ? new URLSearchParams(form) : undefined,
  });
  const body = await res.json();
  if (!res.ok) throw Object.assign(new Error(body?.error?.code ?? "stripe_error"), { code: "stripe_error", message: body?.error?.message });
  return body;
}

export function plans() {
  return {
    project: null,
    free: { id: "free", name: "Free", price: 0, perMonth: null, unit: "in-browser swaps", note: "Free in-browser swaps, no account" },
    tiers: [
      { ...TIERS.pro, period: "month", priceUsd: TIERS.pro.monthly, checkout: true, intro: { priceUsd: 2, note: "first month for first-time customers" } },
      { ...TIERS.pro, id: "pro-annual", period: "year", priceUsd: TIERS.pro.annual, perMonth: Math.round(TIERS.pro.annual / 12 * 100) / 100, checkout: true },
      { ...TIERS.studio, period: "month", priceUsd: TIERS.studio.monthly, checkout: true },
      { ...TIERS.studio, id: "studio-annual", period: "year", priceUsd: TIERS.studio.annual, perMonth: Math.round(TIERS.studio.annual / 12 * 100) / 100, checkout: true },
      { ...TIERS.pack, period: "once", priceUsd: TIERS.pack.once, checkout: true },
    ],
    salesOpen: true,
  };
}

export async function handlePayApi(request, env, url, pathname, method) {
  if (pathname === "/api/pay/status" && method === "GET") {
    const key = secretKey(env);
    return json({ keysBound: Boolean(key), mode: key ? (/^sk_live_|^rk_live_/.test(key) ? "live" : "test") : null, salesOpen: salesOpen(env) });
  }
  if (pathname === "/api/pay/plan" && method === "GET") {
    const p = plans();
    p.salesOpen = salesOpen(env);
    p.project = env.SHIPSITE_PROJECT_ID ?? null;
    if (env.DB) {
      const session = await sessionOf(request, env);
      if (session) {
        const account = await env.DB.prepare("SELECT tier_id, status FROM shipsite_accounts WHERE email = ? AND status = 'active' ORDER BY period_end DESC LIMIT 1").bind(session.email).first();
        p.current = account?.tier_id ? { tierId: account.tier_id, status: account.status } : { tierId: "free" };
      }
    }
    return json(p);
  }
  if (pathname === "/api/pay/checkout" && method === "GET") {
    if (!salesOpen(env)) return error(403, "sales_paused", "Paid plans are not on sale yet.");
    const key = secretKey(env);
    if (!key) return error(503, "payment_not_connected", "Payment is not connected yet.");
    const tier = url.searchParams.get("plan");
    const priceId = tier && env[`PRICE_${tier.toUpperCase().replace(/-/g, "_")}`];
    const amount = tier === "pro" ? TIERS.pro.monthly : tier === "pro-annual" ? TIERS.pro.annual : tier === "studio" ? TIERS.studio.monthly : tier === "studio-annual" ? TIERS.studio.annual : tier === "pack" ? TIERS.pack.once : null;
    if (!amount) return error(400, "unknown_plan", "That plan does not exist.");
    const session = await sessionOf(request, env);
    if (!session) return error(401, "sign_in_required", "Sign in before paying.");
    const success = new URL("/api/pay/return?session_id={CHECKOUT_SESSION_ID}", url.origin).href;
    const cancel = new URL("/pricing/", url.origin).href;
    const form = {
      mode: tier === "pack" ? "payment" : "subscription",
      "success_url": success,
      cancel_url: cancel,
      customer_email: session.email,
      "metadata[shipsite_project_id]": env.SHIPSITE_PROJECT_ID ?? "",
      "metadata[shipsite_tier_id]": tier,
      "metadata[email]": session.email,
      "subscription_data[metadata][shipsite_tier_id]": tier,
    };
    if (priceId) form[tier === "pack" ? "line_items[0][price]" : "line_items[0][price]"] = priceId;
    else {
      form["line_items[0][quantity]"] = "1";
      form["line_items[0][price_data][currency]"] = "usd";
      form["line_items[0][price_data][unit_amount]"] = String(Math.round(amount * 100));
      if (tier === "pack") form["line_items[0][price_data][product_data][name]"] = "AI Cloth Swap credit pack (5 cloud swaps)";
      else {
        form["line_items[0][price_data][product_data][name]"] = tier.startsWith("studio") ? "AI Cloth Swap Studio" : "AI Cloth Swap Pro";
        form["line_items[0][price_data][recurring][interval]"] = tier.endsWith("-annual") ? "year" : "month";
      }
    }
    const checkout = await stripe(env, "POST", "/checkout/sessions", form);
    return json({ url: checkout.url }, 201);
  }
  if (pathname === "/api/pay/return" && method === "GET") {
    const sessionId = url.searchParams.get("session_id");
    if (!secretKey(env)) return error(503, "payment_not_connected", "Payment is not connected yet.");
    if (sessionId) {
      const session = await stripe(env, "GET", `/checkout/sessions/${encodeURIComponent(sessionId)}`);
      if (session.payment_status === "paid" && env.DB) {
        const tier = session.metadata?.shipsite_tier_id ?? "pro";
        const end = new Date(Date.now() + (tier.endsWith("-annual") ? 365 : 31) * 86400000).toISOString();
        await env.DB.prepare("INSERT INTO shipsite_accounts (customer_id, email, tier_id, status, period_start, period_end) VALUES (?, ?, ?, 'active', ?, ?) ON CONFLICT(customer_id) DO UPDATE SET tier_id = excluded.tier_id, status = 'active', period_start = excluded.period_start, period_end = excluded.period_end")
          .bind(session.customer ?? session.id, session.customer_email ?? "", tier, nowIso(), end).run();
      }
    }
    return new Response('<!doctype html><meta http-equiv="refresh" content="0;url=/">', { status: 303, headers: { Location: "/" } });
  }
  if (pathname === "/api/pay/portal" && method === "GET") {
    if (!secretKey(env)) return error(503, "payment_not_connected", "Payment is not connected yet.");
    const session = await sessionOf(request, env);
    if (!session) return error(401, "sign_in_required", "Sign in first.");
    const account = env.DB ? await env.DB.prepare("SELECT customer_id FROM shipsite_accounts WHERE email = ? AND status = 'active' ORDER BY period_end DESC LIMIT 1").bind(session.email).first() : null;
    if (!account?.customer_id) return error(404, "no_subscription", "No active subscription found.");
    const portal = await stripe(env, "POST", "/billing_portal/sessions", { customer: account.customer_id, return_url: new URL("/pricing/", url.origin).href });
    return json({ url: portal.url });
  }
  if (pathname === "/api/pay/webhook" && method === "POST") {
    const signature = request.headers.get("stripe-signature");
    if (!env.PAYMENT_WEBHOOK_SECRET) return error(503, "webhook_not_connected", "The webhook signing secret is not set.");
    // The posted body is not trusted: the event is read back from Stripe by its id with the
    // signed API key, which proves the event exists on this account, and the read-back is used.
    const posted = JSON.parse(await request.text());
    const eventId = String(posted?.id ?? "");
    if (!/^evt_/.test(eventId)) return error(400, "bad_event", "No event id.");
    const read = await fetch(`https://api.stripe.com/v1/events/${encodeURIComponent(eventId)}`, { headers: { Authorization: `Bearer ${secretKey(env)}` } });
    if (!read.ok) return error(400, "unverified_event", "Stripe does not know this event.");
    const event = await read.json();
    const data = event.data?.object ?? {};
    const type = String(event.type ?? "");
    const amountUsd = typeof data.amount_total === "number" ? data.amount_total / 100 : typeof data.amount_refunded === "number" ? data.amount_refunded / 100 : null;
    const tier = data.metadata?.shipsite_tier_id ?? data.subscription?.metadata?.shipsite_tier_id ?? null;
    if (env.DB && tier && ["checkout.session.completed", "customer.subscription.updated", "customer.subscription.deleted", "charge.refunded"].includes(type)) {
      const end = data.current_period_end ? new Date(data.current_period_end * 1000).toISOString() : null;
      await env.DB.prepare("INSERT INTO shipsite_accounts (customer_id, email, tier_id, status, period_start, period_end) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(customer_id) DO UPDATE SET status = excluded.status, tier_id = excluded.tier_id, period_end = COALESCE(excluded.period_end, shipsite_accounts.period_end)")
        .bind(data.customer ?? data.id, data.customer_details?.email ?? data.customer_email ?? "", tier, type.endsWith("deleted") || type === "charge.refunded" ? "cancelled" : "paid" === data.status ? "active" : "active", nowIso(), end).run();
    }
    console.log(`shipsite-payment ${JSON.stringify({ type, tier, amount_usd: amountUsd, project: env.SHIPSITE_PROJECT_ID ?? null })}`);
    return json({ received: true });
  }
  return error(404, "not_found", "No such API route.");
}
