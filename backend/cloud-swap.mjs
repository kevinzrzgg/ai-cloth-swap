// The paid cloud lane: a real AI garment swap generated on the owner's OpenAI key
// (backend-contract.md: POST /api/swap/cloud, OpenAI images/edits with gpt-image-1).
// The free lane runs in the visitor's browser and never touches this route. This lane
// needs a signed-in buyer with allowance: Pro and Pro annual include 270 cloud swaps a
// month, a credit pack includes 65 that never expire; the free tier has none. While the
// owner's OPENAI_API_KEY is not connected the lane answers 503 openai_not_connected and
// nothing is charged, stored or consumed (pricing.md: not a blocker; owner checklist).
import { json, error, newId, nowIso } from "./api.mjs";
import { sessionOf } from "./auth.mjs";

// Entitlements per the owner's pricing contract (backend/pay.mjs TIERS, owner requests 2026-12-30).
export const LIMITS = { pro: 270, "pro-annual": 270, studio: 600, "studio-annual": 600, pack: 65 };

const MAX_BYTES = 15 * 1024 * 1024; // the same cap the browser tool enforces
const RATE_PER_MINUTE = 10; // backend-contract.md: at most 10 cloud runs a minute per account
const KEEP_DAYS = 7; // results are deleted 7 days after generation
const keepDaysFor = (tier) => (String(tier).startsWith("studio") ? 30 : KEEP_DAYS); // Studio keeps results 30 days
const PART_CHARS = 900000; // shipsite_swap_images stores a result's base64 in ~0.9 MB parts
const METER_WINDOW_DAYS = 30; // a subscription's allowance renews every 30 days

const PROMPT_BASE =
  "Swap the clothing worn by the person in the first image with the garment shown in the second image. " +
  "Keep the person's face, hair, pose, body shape, skin and the background exactly as photographed. " +
  "The new garment must fit the body naturally, with realistic folds, shadows and lighting that match the original photo.";

const accountRow = async (env, email) =>
  env.DB
    ? env.DB
        .prepare(
          "SELECT customer_id, tier_id, status, period_start, period_end FROM shipsite_accounts WHERE email = ? AND status = 'active' ORDER BY period_end DESC LIMIT 1",
        )
        .bind(email)
        .first()
    : null;

/** Cloud swaps used by this account in its current window: a subscription's allowance
 * renews every 30 days (Pro monthly and Pro annual alike), a credit pack's swaps count
 * from its own purchase date and never expire. Failed runs never consume allowance. */
export const usedOf = async (env, account) => {
  if (!env.DB || !account) return 0;
  const since =
    account.tier_id === "pack"
      ? account.period_start ?? "1970-01-01T00:00:00.000Z"
      : new Date(Date.now() - METER_WINDOW_DAYS * 86400000).toISOString();
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM shipsite_cloud_swaps WHERE customer_id = ? AND status = 'done' AND created_at >= ?",
  )
    .bind(account.customer_id, since)
    .first();
  return row?.n ?? 0;
};

/** The account's cloud allowance: { tier, limit, used, remaining }, or tier null when it has none. */
export const allowanceOf = async (env, email) => {
  const account = await accountRow(env, email);
  const tier = account && LIMITS[account.tier_id] ? account.tier_id : null;
  if (!tier || !env.DB) return { tier: null, limit: 0, used: 0, remaining: 0 };
  const limit = LIMITS[tier];
  const used = await usedOf(env, account);
  return { tier, limit, used, remaining: Math.max(0, limit - used), account };
};

/** One funnel event from the server: aggregate rows only, no session identifiers. */
const track = (env, name, path, props) =>
  env.DB
    ? env.DB
        .prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(newId("evt_"), String(name).slice(0, 64), String(path).slice(0, 300), JSON.stringify(props ?? {}), nowIso(), "")
        .run()
    : null;

const cleanupExpired = (env) =>
  env.DB
    ? env.DB
        .prepare("DELETE FROM shipsite_swap_images WHERE swap_id IN (SELECT id FROM shipsite_cloud_swaps WHERE expires_at IS NOT NULL AND expires_at < ?)")
        .bind(nowIso())
        .run()
        .then(() => env.DB.prepare("DELETE FROM shipsite_cloud_swaps WHERE expires_at IS NOT NULL AND expires_at < ?").bind(nowIso()).run())
    : null;

const readForm = async (request) => {
  const form = await request.formData();
  const person = form.get("person_image");
  const garment = form.get("garment_image");
  const promptField = form.get("prompt");
  return { person, garment, prompt: typeof promptField === "string" ? promptField : "" };
};

const checkUpload = (file) => {
  if (!file || typeof file === "string") return error(400, "missing_image", "Send both person_image and garment_image.");
  if (file.size > MAX_BYTES) return error(413, "file_too_large", "A picture is over the 15 MB limit. Use a smaller file.");
  const name = String(file.name ?? "");
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|avif|gif|bmp)$/i.test(name))
    return error(400, "not_an_image", "Send image files only.");
  return null;
};

/** The whole result, cut into base64 parts the D1 table can hold (no R2 on this account). */
const storeImage = async (env, swapId, b64) => {
  const parts = Math.ceil(b64.length / PART_CHARS);
  for (let part = 0; part < parts; part++) {
    await env.DB
      .prepare("INSERT INTO shipsite_swap_images (swap_id, part, data) VALUES (?, ?, ?)")
      .bind(swapId, part, b64.slice(part * PART_CHARS, (part + 1) * PART_CHARS))
      .run();
  }
};

const loadResult = async (env, swapId) => {
  const parts = await env.DB.prepare("SELECT data FROM shipsite_swap_images WHERE swap_id = ? ORDER BY part").bind(swapId).all();
  if (!parts.results?.length) return null;
  return parts.results.map((r) => r.data).join("");
};

const pngResponse = (b64) => {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(bytes, {
    status: 200,
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" },
  });
};

async function runCloudSwap(request, env, url, ctx) {
  const session = await sessionOf(request, env);
  if (!session) return error(401, "auth_required", "Sign in to use cloud swaps.");
  const allowance = await allowanceOf(env, session.email);
  if (!allowance.tier || allowance.remaining <= 0)
    return error(402, "allowance_exhausted", "Your plan has no cloud swaps left.", { limit: allowance.limit, used: allowance.used, remaining: 0 });
  if (!env.OPENAI_API_KEY)
    return error(503, "openai_not_connected", "Cloud generation is not connected yet.", { detail: "add OPENAI_API_KEY in Studio" });

  const rateRow = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM shipsite_cloud_swaps WHERE customer_id = ? AND created_at >= ?")
    .bind(allowance.account.customer_id, new Date(Date.now() - 60000).toISOString())
    .first();
  if ((rateRow?.n ?? 0) >= RATE_PER_MINUTE) return error(429, "rate_limited", "Too many runs in a minute. Try again shortly.");

  const idempotency = (request.headers.get("Idempotency-Key") ?? "").slice(0, 80);
  if (idempotency) {
    const existing = await env.DB
      .prepare("SELECT id, status FROM shipsite_cloud_swaps WHERE customer_id = ? AND idempotency_key = ? AND status = 'done' ORDER BY created_at DESC LIMIT 1")
      .bind(allowance.account.customer_id, idempotency)
      .first();
    if (existing) {
      const b64 = await loadResult(env, existing.id);
      if (b64)
        return json({
          result_url: `/api/swap/image/${existing.id}`,
          expires_at: new Date(Date.now() + keepDaysFor(allowance.tier) * 86400000).toISOString(),
        });
    }
  }

  let form;
  try {
    form = await readForm(request);
  } catch {
    return error(400, "missing_image", "Send both person_image and garment_image.");
  }
  const badPerson = checkUpload(form.person);
  if (badPerson) return badPerson;
  const badGarment = checkUpload(form.garment);
  if (badGarment) return badGarment;

  const swapId = newId("swp_");
  await env.DB
    .prepare("INSERT INTO shipsite_cloud_swaps (id, customer_id, idempotency_key, status, created_at, expires_at) VALUES (?, ?, ?, 'pending', ?, ?)")
    .bind(swapId, allowance.account.customer_id, idempotency || null, nowIso(), new Date(Date.now() + keepDaysFor(allowance.tier) * 86400000).toISOString())
    .run();

  const personBytes = await form.person.arrayBuffer();
  const garmentBytes = await form.garment.arrayBuffer();
  const look = form.prompt.trim().slice(0, 300);
  const prompt = PROMPT_BASE + (look ? ` The requested look is: ${look}.` : "");

  const out = new FormData();
  out.append("model", String(env.OPENAI_IMAGE_MODEL ?? "gpt-image-1"));
  out.append("prompt", prompt);
  out.append("n", "1");
  out.append("input_fidelity", "high");
  out.append("image[]", new Blob([personBytes], { type: form.person.type || "image/png" }), "person.png");
  out.append("image[]", new Blob([garmentBytes], { type: form.garment.type || "image/png" }), "garment.png");

  let body;
  try {
    const answer = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: out,
    });
    body = await answer.json().catch(() => null);
    if (!answer.ok || !body?.data?.[0]?.b64_json) {
      const reason = body?.error?.message ?? `OpenAI answered ${answer.status}`;
      await env.DB.prepare("UPDATE shipsite_cloud_swaps SET status = 'failed', error = ? WHERE id = ?").bind(reason.slice(0, 300), swapId).run();
      if (ctx) ctx.waitUntil(cleanupExpired(env));
      return error(502, "provider_error", `Cloud generation failed: ${reason.slice(0, 200)}`);
    }
  } catch (thrown) {
    await env.DB.prepare("UPDATE shipsite_cloud_swaps SET status = 'failed', error = ? WHERE id = ?").bind(String(thrown).slice(0, 300), swapId).run();
    if (ctx) ctx.waitUntil(cleanupExpired(env));
    return error(502, "provider_error", "Cloud generation failed: the AI service could not be reached. Check the connection and try again.");
  }

  await storeImage(env, swapId, body.data[0].b64_json);
  await env.DB.prepare("UPDATE shipsite_cloud_swaps SET status = 'done' WHERE id = ?").bind(swapId).run();
  if (ctx) ctx.waitUntil(cleanupExpired(env));

  // first_paid_use: the first cloud run this account ever completes (selling funnel).
  const doneRow = await env.DB.prepare("SELECT COUNT(*) AS n FROM shipsite_cloud_swaps WHERE customer_id = ? AND status = 'done'").bind(allowance.account.customer_id).first();
  if ((doneRow?.n ?? 0) === 1) {
    await track(env, "first_paid_use", "/api/swap/cloud", {
      site_version_id: env.SHIPSITE_EVENT_VERSION ?? undefined,
      tier: allowance.tier,
      lane: "cloud",
    });
  }

  return json({ result_url: `/api/swap/image/${swapId}`, expires_at: new Date(Date.now() + keepDaysFor(allowance.tier) * 86400000).toISOString() });
}

async function serveImage(request, env, swapId) {
  const session = await sessionOf(request, env);
  if (!session) return error(401, "auth_required", "Sign in to open this result.");
  const row = await env.DB.prepare("SELECT customer_id, expires_at FROM shipsite_cloud_swaps WHERE id = ?").bind(swapId).first();
  if (!row || row.customer_id !== session.email) return error(404, "not_found", "That result is gone or expired.");
  if (row.expires_at && row.expires_at < nowIso()) return error(404, "not_found", "That result expired. Results are kept for 7 days on Pro and the credit pack, 30 days on Studio.");
  const b64 = await loadResult(env, swapId);
  if (!b64) return error(404, "not_found", "That result is gone or expired.");
  return pngResponse(b64);
}

export async function handleCloudSwap(request, env, url, pathname, method, ctx) {
  if (pathname === "/api/swap/cloud" && method === "POST") return runCloudSwap(request, env, url, ctx);
  const imageMatch = /^\/api\/swap\/image\/([a-z0-9]+)$/.exec(pathname);
  if (imageMatch && method === "GET") return serveImage(request, env, imageMatch[1]);
  return error(404, "not_found", "No such API route.");
}
