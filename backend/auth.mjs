// Google sign-in (only when the site's own GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are on the Worker).
import { json, error, newId, nowIso } from "./api.mjs";

const COOKIE = "shipsite_session";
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

export async function handleAuthApi(request, env, url, pathname, method) {
  if (pathname === "/api/auth/config" && method === "GET") {
    return json({ enabled: connected(env), methods: connected(env) ? ["google"] : [], salesOpen: env.SHIPSITE_PUBLIC_SALES !== "false" });
  }
  if (pathname === "/api/auth/me" && method === "GET") {
    if (!env.DB) return json({ signedIn: false });
    const session = await sessionOf(request, env);
    if (!session) return json({ signedIn: false });
    let plan = { id: "free", name: "Free" };
    if (env.DB) {
      const account = await env.DB.prepare("SELECT tier_id, status FROM shipsite_accounts WHERE email = ? AND status = 'active' ORDER BY period_end DESC LIMIT 1").bind(session.email).first();
      if (account?.tier_id) plan = { id: account.tier_id, name: account.tier_id[0].toUpperCase() + account.tier_id.slice(1) };
    }
    return json({ signedIn: true, email: session.email, name: session.name, plan });
  }
  if (pathname === "/api/auth/logout" && method === "POST") {
    const session = env.DB ? await sessionOf(request, env) : null;
    if (session) await env.DB.prepare("DELETE FROM shipsite_sessions WHERE id = ?").bind(session.id).run();
    return json({ ok: true }, 200, { "Set-Cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
  }
  if (pathname === "/api/auth/google/start" && method === "GET") {
    if (!connected(env)) return error(503, "sign_in_not_connected", "Sign-in is not connected yet.");
    // The destination the visitor chose rides in the state so the registered redirect_uri
    // (a fixed path, no query) keeps matching; the callback restores it after sign-in.
    const rawNext = url.searchParams.get("next") ?? "/";
    const safeNext = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
    const state = newId("st_") + "|" + safeNext;
    const redirect = new URL("/api/auth/google/callback", url.origin).href;
    const target = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    target.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: redirect,
      response_type: "code",
      scope: "openid email profile",
      state,
      access_type: "online",
      prompt: "select_account",
    }).toString();
    return json({ url: target.href }, 200);
  }
  if (pathname === "/api/auth/google/callback" && method === "GET") {
    if (!connected(env)) return error(503, "sign_in_not_connected", "Sign-in is not connected yet.");
    const code = url.searchParams.get("code");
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
    // Land the visitor where they were headed (a paid-plan checkout link, most often).
    const stateParts = (url.searchParams.get("state") ?? "").split("|");
    const rawNext = stateParts[1] ?? "/";
    const safeNext = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
    const headers = { "Set-Cookie": `${COOKIE}=${id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * DAY / 1000}`, Location: safeNext, "Content-Type": "text/html; charset=utf-8"};
    return new Response('<!doctype html><meta http-equiv="refresh" content="0;url=/"><p>Signed in.</p>', { status: 303, headers });
  }
  return error(404, "not_found", "No such API route.");
}
