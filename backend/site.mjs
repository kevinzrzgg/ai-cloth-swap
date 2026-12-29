// Contact form: kept in D1 (shipsite_contact_messages), rate limited per visitor.
// (Email sending waits for the owner's own email provider key in
// SHIPSITE_SECRET_NAMES; owner-accounts.md forbids building any email sending
// and declaring any email key until then.)
import { json, error, newId, nowIso } from "./api.mjs";

const LIMIT = 5;
const WINDOW_MS = 10 * 60 * 1000;

export async function handleSiteApi(request, env, pathname, method) {
  if (pathname === "/api/_site/contact" && (method === "POST" || method === "PUT")) {
    if (!env.DB) return error(503, "database_not_connected", "The message store is not connected.");
    let body;
    try {
      body = await request.json();
    } catch {
      return error(400, "bad_request", "Send the form as JSON.");
    }
    const message = String(body?.message ?? "").trim();
    const email = String(body?.email ?? "").trim();
    const name = String(body?.name ?? "").trim();
    if (message.length < 3 || message.length > 5000) return error(422, "invalid_message", "The message needs 3 to 5000 characters.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error(422, "invalid_email", "Enter an email address the reply can go to.");
    const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const since = new Date(Date.now() - WINDOW_MS).toISOString();
    const { count } = await env.DB.prepare("SELECT COUNT(*) AS count FROM shipsite_contact_messages WHERE json_extract(payload, '$.ip') = ? AND created_at > ?")
      .bind(ip, since).first();
    if ((count ?? 0) >= LIMIT) return error(429, "rate_limited", "Too many messages in a short time; try again in a few minutes.");
    const id = newId("msg_");
    const payload = JSON.stringify({ name, email, message, ip, page: String(body?.path ?? "/contact/") });
    await env.DB.prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)")
      .bind(id, String(body?.path ?? "/contact/"), payload, nowIso()).run();
    return json({ ok: true, stored: true, id }, 201);
  }
  if (pathname === "/api/_site/events" && method === "POST") {
    if (!env.DB) return json({ ok: false }, 202);
    let events;
    try {
      const body = await request.json();
      events = Array.isArray(body) ? body : Array.isArray(body?.events) ? body.events : body && typeof body.name === "string" ? [body] : null;
      if (!Array.isArray(events)) throw new Error("shape");
    } catch {
      return error(400, "bad_request", "Send the events as a JSON array.");
    }
    if (!events.length) return json({ ok: true });
    const cutoff = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();
    const at = nowIso();
    const stmts = events.slice(0, 50).map((e) =>
      env.DB.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(newId("evt_"), String(e?.name ?? "").slice(0, 64), String(e?.path ?? "").slice(0, 300), JSON.stringify(e?.props ?? {}), at, String(e?.sid ?? request.headers.get("CF-Connecting-IP") ?? "").slice(0, 80)),
    );
    stmts.push(env.DB.prepare("DELETE FROM shipsite_events WHERE occurred_at < ?").bind(cutoff));
    try {
      await env.DB.batch(stmts);
    } catch {
      // Analytics is best effort: a store that is not migrated yet never breaks the page.
      return json({ ok: false }, 202);
    }
    return json({ ok: true, stored: events.length }, 201);
  }
  // Trust beside the offer: this week's real finished swaps, counted from the same
  // events the tool itself reports (orq: show the last-7-days real results). The page
  // hides a zero count — a number is proof only when one exists — so the endpoint
  // answers honestly and the display decides.
  if (pathname === "/api/_site/stats/weekly" && method === "GET") {
    const headers = { "Cache-Control": "public, max-age=60" };
    if (!env.DB) return json({ results: 0, windowDays: 7 }, 200, headers);
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const row = await env.DB.prepare("SELECT COUNT(*) AS results FROM shipsite_events WHERE name = 'task_complete' AND occurred_at > ?")
      .bind(since).first();
    return json({ results: row?.results ?? 0, windowDays: 7 }, 200, headers);
  }
  // Trust beside the offer: this week's real finished swaps, counted from the same
  // events the tool itself reports (orq: show the last-7-days real results). The page
  // hides a zero count — a number is proof only when one exists — so the endpoint
  // answers honestly and the display decides.
  if (pathname === "/api/_site/stats/weekly" && method === "GET") {
    const headers = { "Cache-Control": "public, max-age=60" };
    if (!env.DB) return json({ results: 0, windowDays: 7 }, 200, headers);
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const row = await env.DB.prepare("SELECT COUNT(*) AS results FROM shipsite_events WHERE name = 'task_complete' AND occurred_at > ?")
      .bind(since).first();
    return json({ results: row?.results ?? 0, windowDays: 7 }, 200, headers);
  }
  return error(404, "not_found", "No such API route.");
}
