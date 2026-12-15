// Google sign-in (only when the site's own GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are on the Worker).
// The contract components/AccountArea.tsx reads (owner-accounts.md, sign-in):
//   GET  /api/auth/config  -> { sign_in_ready: boolean, ... }
//   GET  /api/auth/google/start?returnTo=<local path>  -> 302 to Google (never a raw JSON page)
//   GET  /api/auth/google/callback     -> session cookie (HttpOnly) + readable shipsite_session_hint, 303 to returnTo
//   GET  /api/auth/me         -> {"signedIn": true, "user": {"email","name","picture"}, "plan": "<tier id>"|"free", "subscription": true|false} for a session, 401 without one
//   POST /api/auth/logout      -> JSON for a fetch (x-requested-with), 303 to the home page for a browser navigation
import { json, error, newId, nowIso } from "./api.mjs";

const COOKIE = "shipsite_session";
const HINT = "shipsite_session_hint";
const DAY = 86400000;

export async function sessionOf(request, env) {
  const cookie = request.headers.get("Cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_\\-]+)`));
  if (!match || !env.DB) return null;
  const row = await env.DB.prepare("SELECT * FROM shipsite_sessions WHERE id = ?").bind(match[1]).first();
  if (!row) return null;
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) return null;
  return row;
}

const connected = (env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

/** A same-origin target only: a local path, or an absolute https URL reduced to its path (never a protocol-relative or backslashed one). */
const localPath = (value) => {
  let path = typeof value === "string" ? value : "";
  if (/^https:\/\/[^/]/.test(path)) {
    try { const parsed = new URL(path); path = `${parsed.pathname}${parsed.search}${parsed.hash}`; } catch { path = "/"; }
  }
  return path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") && !/[\r\n]/.test(path)
    ? path.slice(0, 512)
    : "/";
};

const clearCookieHeaders = () => new Headers([
  ["Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`],
  ["Set-Cookie", `${HINT}=; Path=/; Secure; SameSite=Lax; Max-Age=0`],
]);

export async function handleAuthApi(request, env, url, pathname, method) {
  if (pathname === "/api/auth/config" && method === "GET") {
    const ready = connected(env);
    return json({ enabled: ready, sign_in_ready: ready, methods: ready ? ["google"] : [], salesOpen: env.SHIPSITE_PUBLIC_SALES !== "false" });
  }
  if (pathname === "/api/auth/me" && method === "GET") {
    const session = await sessionOf(request, env);
    if (!session) return json({ signedIn: false }, 401);
    const account = env.DB
      ? await env.DB.prepare("SELECT tier_id, status FROM shipsite_accounts WHERE email = ? AND status = 'active' ORDER BY period_end DESC LIMIT 1").bind(session.email).first()
      : null;
    const tier = account?.tier_id && String(account.tier_id) !== "free" ? String(account.tier_id) : "free";
    return json({
      signedIn: true,
      user: { email: session.email, name: session.name || null, picture: null },
      plan: tier,
      subscription: tier !== "free",
    });
  }
  if (pathname === "/api/auth/logout" && method === "POST") {
    const session = env.DB ? await sessionOf(request, env) : null;
    if (session) await env.DB.prepare("DELETE FROM shipsite_sessions WHERE id = ?").bind(session.id).run();
    const fetchMarker = request.headers.get("x-requested-with");
    const acceptsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
    const clearHeaders = clearCookieHeaders();
    if (!fetchMarker && acceptsHtml) {
      clearHeaders.set("Location", "/");
      return new Response(null, { status: 303, headers: clearHeaders });
    }
    clearHeaders.set("Content-Type", "application/json; charset=utf-8");
    clearHeaders.set("Cache-Control", "no-store");
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: clearHeaders });
  }
  if (pathname === "/api/auth/google/start" && method === "GET") {
    if (!connected(env)) return error(503, "sign_in_not_connected", "Sign-in is not connected yet.");
    const state = newId("st_");
    const back = localPath(url.searchParams.get("returnTo"));
    const redirect = new URL("/api/auth/google/callback", url.origin).href;
    const target = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    target.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: redirect,
      response_type: "code",
      scope: "openid email profile",
      state: `${state}~${encodeURIComponent(back)}`,
      access_type: "online",
      prompt: "select_account",
    }).toString();
    return new Response(null, { status: 302, headers: { Location: target.href, "Cache-Control": "no-store" } });
  }
  if (pathname === "/api/auth/google/callback" && method === "GET") {
    if (!connected(env)) return error(503, "sign_in_not_connected", "Sign-in is not connected yet.");
    const code = url.searchParams.get("code");
    const rawState = url.searchParams.get("state") ?? "";
    const sep = rawState.indexOf("~");
    const back = localPath(sep >= 0 ? decodeURIComponent(rawState.slice(sep + 1)) : "/");
    if (!code) return error(400, "missing_code", "Google did not return a sign-in code.");
    const token = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: new URL("/api/auth/google/callback", url.origin).href, grant_type: "authorization_code" }),
    }).then((r) => r.json());
    if (!token?.id_token) return error(502, "sign_in_failed", "Google did not complete the sign-in.");
    const claims = JSON.parse(atob(token.id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (!claims.email) return error(502, "sign_in_failed", "Google returned no email address.");
    const id = newId("ses_");
    if (env.DB) {
      await env.DB.prepare("INSERT INTO shipsite_sessions (id, email, name, created_at, expires_at) VALUES (?, ?, ?, ?, ?)")
        .bind(id, claims.email, claims.name ?? "", nowIso(), new Date(Date.now() + 30 * DAY).toISOString()).run();
    }
    const headers = new Headers({ Location: back, "Content-Type": "text/html; charset=utf-8" });
    headers.append("Set-Cookie", `${COOKIE}=${id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * DAY / 1000}`);
    headers.append("Set-Cookie", `${HINT}=${id}; Path=/; Secure; SameSite=Lax; Max-Age=${30 * DAY / 1000}`);
    const safeBack = back.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    return new Response(`<!doctype html><meta http-equiv="refresh" content="0;url=${safeBack}"><p>Signed in.</p>`, { status: 303, headers });
  }
  return error(404, "not_found", "No such API route.");
}
