// The paid cloud lane: a real AI garment swap generated on the owner's Replicate key
// (backend-contract.md: POST /api/swap/cloud — Replicate image editing on REPLICATE_API_TOKEN,
// `Prefer: wait`, the site records only the provider's result URL and never the visitor's
// photos; free tier never uploads). This lane needs a signed-in buyer with allowance: Pro and
// Pro annual include 270 cloud swaps a month, Studio 450, a credit pack 65 that never expire;
// the free tier has none. While REPLICATE_API_TOKEN is not connected the lane answers
// 503 replicate_not_connected and nothing is charged, stored or consumed (pricing.md).
// Failed runs never consume allowance; a failed run retried with the same Idempotency-Key
// keeps the same job id.
import { json, error, newId, nowIso } from "./api.mjs";
import { sessionOf } from "./auth.mjs";
import { recordTrialTask } from "./trial-task.mjs";

// Entitlements per the owner's pricing contract (backend/pay.mjs TIERS, owner requests 2026-12-30).
export const LIMITS = { pro: 270, "pro-annual": 270, studio: 450, "studio-annual": 450, pack: 65 };

const MAX_BYTES = 15 * 1024 * 1024; // the same cap the browser tool enforces
const RATE_PER_MINUTE = 10; // backend-contract.md: at most 10 cloud runs a minute per account
const KEEP_DAYS = 7; // result URLs are purged 7 days after generation (Studio 30)
const keepDaysFor = (tier) => (String(tier).startsWith("studio") ? 30 : KEEP_DAYS);
const IDEMPOTENT_WINDOW_MS = 24 * 3600000; // a retry matches a run from the last 24 hours
const METER_WINDOW_DAYS = 30; // a subscription's allowance renews every 30 days

// The provider call: api.replicate.com is the plan-approved host for this operation.
// The owner can point REPLICATE_BASE_URL at a compatible service and REPLICATE_MODEL
// at another hosted image-editing model without a code change.
const REPLICATE_BASE = () => process.env?.REPLICATE_BASE_URL ?? "https://api.replicate.com";
const MODEL = (env) => String(env.REPLICATE_MODEL ?? "google/nano-banana");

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

// Purge expired rows (the stored result URL goes with them), and any leftover base64
// chunks the pre-Replicate lane once wrote to shipsite_swap_images.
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
  const person = form.get("person_photo") ?? form.get("person_image");
  const garment = form.get("garment_image");
  const promptField = form.get("prompt");
  const scale = Number(form.get("fit_scale"));
  const rotation = Number(form.get("fit_rotation"));
  return {
    person,
    garment,
    prompt: typeof promptField === "string" ? promptField : "",
    fitScale: Number.isFinite(scale) ? scale : null,
    fitRotation: Number.isFinite(rotation) ? rotation : null,
  };
};

const checkUpload = (file) => {
  if (!file || typeof file === "string") return error(400, "missing_image", "Send both person_photo and garment_image.");
  if (file.size > MAX_BYTES) return error(413, "file_too_large", "A picture is over the 15 MB limit. Use a smaller file.");
  const name = String(file.name ?? "");
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|avif|gif|bmp)$/i.test(name))
    return error(400, "not_an_image", "Send image files only.");
  return null;
};

const dataUri = async (file) => {
  const bytes = await file.arrayBuffer();
  let binary = "";
  const chunk = 0x8000;
  const view = new Uint8Array(bytes);
  for (let i = 0; i < view.length; i += chunk) binary += String.fromCharCode(...view.subarray(i, i + chunk));
  return `data:${file.type || "image/png"};base64,${btoa(binary)}`;
};

const fitNotes = (fitScale, fitRotation) => {
  const notes = [];
  if (fitScale !== null && fitScale >= 0 && fitScale <= 200 && fitScale !== 100)
    notes.push(`Scale the garment region to ${Math.round(fitScale)}% of its natural fit.`);
  if (fitRotation !== null && fitRotation >= -180 && fitRotation <= 180 && Math.abs(fitRotation) >= 1)
    notes.push(`Rotate the garment region by ${Math.round(fitRotation)} degrees to match the pose.`);
  return notes.length ? ` ${notes.join(" ")}` : "";
};

/** The account's metering facts for one settled run (trial-task.mjs contract). */
const trialFacts = (env, swapId, outcome) => ({
  projectId: env.SHIPSITE_PROJECT_ID ?? null,
  jobId: swapId, // stable across retries: a retried run reuses the failed row's id
  completedAt: nowIso(),
  outcome,
  access: "paid", // this lane exists only for buyers; the free tier has no cloud allowance
  costMicros: null, // real Replicate billing is reconciled at launch (pricing.md); no estimate
  allowance: null, // the free-tier 30-day limit does not apply to this paid lane
  hit: null,
  production: env.SHIPSITE_ENVIRONMENT === "production",
  analyticsAllowed: true, // the site's aggregate analytics is on (site-config)
  realVisitor: true,
  probe: false,
  test: false,
  sample: false,
});

async function runCloudSwap(request, env, url, ctx) {
  const session = await sessionOf(request, env);
  if (!session) return error(401, "not_signed_in", "Sign in to use cloud swaps.");
  const allowance = await allowanceOf(env, session.email);
  if (!allowance.tier || allowance.remaining <= 0)
    return error(402, "quota_exceeded", "Your plan has no cloud swaps left. Upgrade on the pricing page for more.", {
      limit: allowance.limit,
      used: allowance.used,
      remaining: 0,
    });
  if (!env.REPLICATE_API_TOKEN)
    return error(503, "replicate_not_connected", "Cloud swaps are not connected yet.", { detail: "add REPLICATE_API_TOKEN on the Worker" });

  const rateRow = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM shipsite_cloud_swaps WHERE customer_id = ? AND created_at >= ?")
    .bind(allowance.account.customer_id, new Date(Date.now() - 60000).toISOString())
    .first();
  if ((rateRow?.n ?? 0) >= RATE_PER_MINUTE) return error(429, "rate_limited", "Too many runs in a minute. Try again shortly.");

  const idempotency = (request.headers.get("Idempotency-Key") ?? "").slice(0, 80);
  let swapId = null;
  if (idempotency) {
    const existing = await env.DB
      .prepare(
        "SELECT id, status, object_key, created_at FROM shipsite_cloud_swaps WHERE customer_id = ? AND idempotency_key = ? AND created_at >= ? ORDER BY created_at DESC LIMIT 1",
      )
      .bind(allowance.account.customer_id, idempotency, new Date(Date.now() - IDEMPOTENT_WINDOW_MS).toISOString())
      .first();
    if (existing?.status === "done" && existing.object_key) {
      return json({
        id: existing.id,
        status: "done",
        result_urls: [existing.object_key],
        expires_at: new Date(Date.now() + keepDaysFor(allowance.tier) * 86400000).toISOString(),
      });
    }
    if (existing?.status === "pending") return error(409, "in_progress", "A run with this key is still in progress.");
    if (existing?.status === "failed") swapId = existing.id; // retry keeps the same job id
  }

  let form;
  try {
    form = await readForm(request);
  } catch {
    return error(400, "missing_image", "Send both person_photo and garment_image.");
  }
  const badPerson = checkUpload(form.person);
  if (badPerson) return badPerson;
  const badGarment = checkUpload(form.garment);
  if (badGarment) return badGarment;

  const expiresAt = new Date(Date.now() + keepDaysFor(allowance.tier) * 86400000).toISOString();
  if (swapId) {
    await env.DB.prepare("UPDATE shipsite_cloud_swaps SET status = 'pending', error = NULL, object_key = NULL, expires_at = ? WHERE id = ?").bind(expiresAt, swapId).run();
  } else {
    swapId = newId("swp_");
    await env.DB
      .prepare("INSERT INTO shipsite_cloud_swaps (id, customer_id, idempotency_key, status, created_at, expires_at) VALUES (?, ?, ?, 'pending', ?, ?)")
      .bind(swapId, allowance.account.customer_id, idempotency || null, nowIso(), expiresAt)
      .run();
  }

  const prompt = PROMPT_BASE + (form.prompt.trim() ? ` The requested look is: ${form.prompt.trim().slice(0, 300)}.` : "") + fitNotes(form.fitScale, form.fitRotation);

  let outputUrl = null;
  try {
    const answer = await fetch(`${REPLICATE_BASE()}/v1/models/${MODEL(env)}/predictions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.REPLICATE_API_TOKEN}`,
        "Content-Type": "application/json",
        Prefer: "wait", // block until the prediction settles instead of polling
      },
      body: JSON.stringify({
        input: {
          prompt,
          image_input: [await dataUri(form.person), await dataUri(form.garment)],
          output_format: "png",
        },
      }),
    });
    const body = await answer.json().catch(() => null);
    const output = body?.output;
    const candidate = Array.isArray(output) ? output.find((u) => typeof u === "string") : output;
    if (!answer.ok || typeof candidate !== "string") {
      const reason = String(body?.detail ?? body?.title ?? `Replicate answered ${answer.status}`);
      await env.DB.prepare("UPDATE shipsite_cloud_swaps SET status = 'failed', error = ? WHERE id = ?").bind(reason.slice(0, 300), swapId).run();
      if (ctx) ctx.waitUntil(cleanupExpired(env));
      try {
        await recordTrialTask(env.DB, trialFacts(env, swapId, "error"));
      } catch {}
      return error(502, "provider_error", `Cloud generation failed: ${reason.slice(0, 200)}`);
    }
    outputUrl = candidate;
  } catch (thrown) {
    await env.DB.prepare("UPDATE shipsite_cloud_swaps SET status = 'failed', error = ? WHERE id = ?").bind(String(thrown).slice(0, 300), swapId).run();
    if (ctx) ctx.waitUntil(cleanupExpired(env));
    try {
      await recordTrialTask(env.DB, trialFacts(env, swapId, "error"));
    } catch {}
    return error(502, "provider_error", "Cloud generation failed: the AI service could not be reached. Check the connection and try again.");
  }

  // The photo was forwarded and never stored; the site keeps only the provider's result URL.
  await env.DB.prepare("UPDATE shipsite_cloud_swaps SET status = 'done', object_key = ? WHERE id = ?").bind(outputUrl, swapId).run();
  if (ctx) ctx.waitUntil(cleanupExpired(env));
  try {
    await recordTrialTask(env.DB, trialFacts(env, swapId, "ok"));
  } catch {}

  // first_paid_use: the first cloud run this account ever completes (selling funnel).
  const doneRow = await env.DB.prepare("SELECT COUNT(*) AS n FROM shipsite_cloud_swaps WHERE customer_id = ? AND status = 'done'").bind(allowance.account.customer_id).first();
  if ((doneRow?.n ?? 0) === 1) {
    await track(env, "first_paid_use", "/api/swap/cloud", { tier: allowance.tier, lane: "cloud" });
  }

  return json({ id: swapId, status: "done", result_urls: [outputUrl], expires_at: expiresAt });
}

async function serveImage(request, env, swapId) {
  const session = await sessionOf(request, env);
  if (!session) return error(401, "not_signed_in", "Sign in to open this result.");
  const account = await accountRow(env, session.email);
  const row = await env.DB.prepare("SELECT customer_id, expires_at, object_key FROM shipsite_cloud_swaps WHERE id = ?").bind(swapId).first();
  if (!row || !account || row.customer_id !== account.customer_id) return error(404, "not_found", "That result is gone or expired.");
  if (row.expires_at && row.expires_at < nowIso())
    return error(404, "not_found", "That result expired. Results are kept for 7 days on Pro and the credit pack, 30 days on Studio.");
  if (!row.object_key) return error(404, "not_found", "That result is gone or expired.");
  return new Response(null, { status: 302, headers: { Location: row.object_key, "Cache-Control": "no-store" } });
}

export async function handleCloudSwap(request, env, url, pathname, method, ctx) {
  if (pathname === "/api/swap/cloud" && method === "POST") return runCloudSwap(request, env, url, ctx);
  const imageMatch = /^\/api\/swap\/image\/([a-z0-9]+)$/.exec(pathname);
  if (imageMatch && method === "GET") return serveImage(request, env, imageMatch[1]);
  return error(404, "not_found", "No such API route.");
}
