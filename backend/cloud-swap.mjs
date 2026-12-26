// The paid cloud lane: an AI garment swap on Replicate, metered per signed-in buyer.
import { json, error, newId, nowIso } from "./api.mjs";
import { sessionOf } from "./auth.mjs";

const LIMITS = { pro: 20, "pro-annual": 20, studio: 60, "studio-annual": 60, pack: 5 };
const MAX_BYTES = 8 * 1024 * 1024;
const KEEP_DAYS = 7;

async function allowance(env, email) {
  if (!env.DB) return { tier: "free", left: 0, used: 0, limit: 0 };
  const account = await env.DB.prepare("SELECT tier_id FROM shipsite_accounts WHERE email = ? AND status IN ('active','paid') ORDER BY period_end DESC LIMIT 1").bind(email).first();
  const tier = account?.tier_id ?? "free";
  const since = new Date(); since.setUTCDate(1); since.setUTCHours(0, 0, 0, 0);
  const row = tier === "pack"
    ? await env.DB.prepare("SELECT COUNT(*) AS n FROM shipsite_cloud_swaps WHERE customer_id = ? AND status IN ('running','succeeded')").bind(email).first()
    : await env.DB.prepare("SELECT COUNT(*) AS n FROM shipsite_cloud_swaps WHERE customer_id = ? AND status IN ('running','succeeded') AND created_at >= ?").bind(email, since.toISOString()).first();
  const used = row?.n ?? 0;
  const limit = LIMITS[tier] ?? 0;
  return { tier, used, limit, left: Math.max(0, limit - used) };
}

export async function handleCloudSwap(request, env, url, pathname, method) {
  const show = pathname.match(/^\/api\/tool\/cloud-swap\/([A-Za-z0-9_\-]+)(\/image)?$/);
  if (pathname === "/api/tool/cloud-swap" && method === "POST") {
    if (!env.REPLICATE_API_TOKEN) return error(503, "replicate_not_connected", "The cloud swap is not connected yet; the free browser swap keeps working.");
    if (!env.DB) return error(503, "database_not_connected", "The meter is not connected.");
    const session = await sessionOf(request, env);
    if (!session) return error(401, "sign_in_required", "Sign in to use a cloud swap.");
    const idem = request.headers.get("Idempotency-Key");
    if (idem) {
      const prior = await env.DB.prepare("SELECT * FROM shipsite_cloud_swaps WHERE idempotency_key = ? AND created_at > ?").bind(idem, new Date(Date.now() - 600000).toISOString()).first();
      if (prior) return json({ id: prior.id, status: prior.status, error: prior.error || undefined, imageUrl: prior.object_key ? `/api/tool/cloud-swap/${prior.id}/image` : undefined, reused: true });
    }
    const left = await allowance(env, session.email);
    if (left.left <= 0) return error(429, "allowance_exhausted", `This month's ${left.limit} cloud swaps are used.`, { limit: left.limit, used: left.used, resets: "next month" });
    let form;
    try { form = await request.formData(); } catch { return error(400, "bad_request", "Send the two pictures as multipart form data."); }
    const person = form.get("person"); const garment = form.get("garment");
    for (const [name, file] of [["person", person], ["garment", garment]]) {
      if (!(file instanceof File)) return error(422, "missing_file", `Choose a picture for ${name}.`);
      if (file.size > MAX_BYTES) return error(413, "file_too_large", `${name} is over 8 MB.`);
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return error(415, "unsupported_type", `${name} must be a JPEG, PNG or WebP picture.`);
    }
    const clamp = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : dflt; };
    const scale = clamp(form.get("scale"), 30, 200, 100); const alpha = clamp(form.get("alpha"), 20, 100, 70);
    const toDataUri = async (f) => { const b = new Uint8Array(await f.arrayBuffer()); let bin = ""; for (let i = 0; i < b.length; i += 32768) bin += String.fromCharCode(...b.subarray(i, i + 32768)); return `data:${f.type};base64,${btoa(bin)}`; };
    const id = newId("csw_");
    await env.DB.prepare("INSERT INTO shipsite_cloud_swaps (id, customer_id, idempotency_key, status, created_at, expires_at) VALUES (?, ?, ?, 'running', ?, ?)")
      .bind(id, session.email, idem ?? null, nowIso(), new Date(Date.now() + KEEP_DAYS * 86400000).toISOString()).run();
    try {
      const run = await fetch("https://api.replicate.com/v1/predictions", {
        method: "POST",
        headers: { Authorization: `Token ${env.REPLICATE_API_TOKEN}`, "Content-Type": "application/json", Prefer: "wait" },
        body: JSON.stringify({ input: { image: await toDataUri(person), garment: await toDataUri(garment), garment_scale: scale / 100, blend: alpha / 100 } }),
      }).then((r) => r.json());
      const output = Array.isArray(run?.output) ? run.output[0] : run?.output;
      if (run?.status === "failed" || !output) {
        await env.DB.prepare("UPDATE shipsite_cloud_swaps SET status = 'failed', error = ? WHERE id = ?").bind(run?.error ?? "no_output", id).run();
        return error(502, "swap_failed", "The cloud swap did not produce a picture; the swap was not counted.", { id });
      }
      const image = await fetch(output);
      if (!image.ok) throw new Error("image_fetch_failed");
      const bytes = new Uint8Array(await image.arrayBuffer());
      if (bytes.length > 8 * 1024 * 1024) throw new Error("image_too_large");
      const b64 = btoa(String.fromCharCode(...chunkBytes(bytes)));
      await env.DB.batch(insertImageParts(id, b64));
      await env.DB.prepare("UPDATE shipsite_cloud_swaps SET status = 'succeeded', object_key = ? WHERE id = ?").bind(`d1:${id}`, id).run();
      if (left.tier !== "free") {
        const seen = await env.DB.prepare("SELECT id FROM shipsite_events WHERE name = 'first_paid_use' AND sid = ? LIMIT 1").bind(session.email).first();
        if (!seen) {
          await env.DB.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, 'first_paid_use', '/api/tool/cloud-swap', ?, ?, ?)")
            .bind(newId("evt_"), JSON.stringify({ plan: left.tier }), nowIso(), session.email).run();
        }
      }
      return json({ id, status: "succeeded", imageUrl: `/api/tool/cloud-swap/${id}/image`, left: left.left - 1 }, 201);
    } catch (thrown) {
      await env.DB.prepare("UPDATE shipsite_cloud_swaps SET status = 'failed', error = ? WHERE id = ?").bind(String(thrown?.message ?? thrown), id).run();
      return error(500, "swap_failed", "The cloud swap failed; try again.", { id });
    }
  }
  if (show && method === "GET") {
    if (!env.DB) return error(503, "database_not_connected", "The meter is not connected.");
    const row = await env.DB.prepare("SELECT * FROM shipsite_cloud_swaps WHERE id = ?").bind(show[1]).first();
    if (!row) return error(404, "not_found", "No such swap.");
    if (show[2]) {
      const parts = await env.DB.prepare("SELECT data FROM shipsite_swap_images WHERE swap_id = ? ORDER BY part").bind(row.id).all();
      const b64 = (parts.results ?? []).map((p) => p.data).join("");
      if (!b64) return error(410, "expired", "This result was removed after 7 days.");
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Response(bytes, { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=3600" } });
    }
    return json({ id: row.id, status: row.status, error: row.error || undefined, imageUrl: row.object_key ? `/api/tool/cloud-swap/${row.id}/image` : undefined });
  }
  return error(404, "not_found", "No such API route.");
}

function chunkBytes(bytes) {
  const out = [];
  const size = 0x8000;
  for (let i = 0; i < bytes.length; i += size) out.push(bytes.subarray(i, i + size));
  return out;
}

function insertImageParts(id, b64) {
  const size = 900000;
  const stmts = [];
  for (let i = 0, part = 0; i < b64.length; i += size, part++) {
    stmts.push(
      env.DB.prepare("INSERT INTO shipsite_swap_images (swap_id, part, data) VALUES (?, ?, ?)").bind(id, part, b64.slice(i, i + size)),
    );
  }
  return stmts;
}
