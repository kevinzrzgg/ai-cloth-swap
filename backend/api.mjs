// AI Cloth Swap's /api routes, mounted by worker.mjs for every /api/ path.
import { handleSiteApi } from "./site.mjs";
import { handlePayApi } from "./pay.mjs";
import { handleAuthApi, sessionOf } from "./auth.mjs";
import { handleCloudSwap } from "./cloud-swap.mjs";

export function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

export function error(status, code, message, extra = {}) {
  return json({ error: code, message, ...extra }, status);
}

/** Answers an /api request, or null when no route matches. */
export async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  const { pathname } = url;
  const method = request.method.toUpperCase();
  if (!pathname.startsWith("/api/")) return null;
  let out = null;
  try {
    if (pathname.startsWith("/api/_site/")) out = await handleSiteApi(request, env, pathname, method);
    else if (pathname.startsWith("/api/pay/")) out = await handlePayApi(request, env, url, pathname, method);
    else if (pathname.startsWith("/api/auth/")) out = await handleAuthApi(request, env, url, pathname, method);
    else if (pathname.startsWith("/api/swap/")) out = await handleCloudSwap(request, env, url, pathname, method, ctx);
    else out = error(404, "not_found", "No such API route.");
  } catch (thrown) {
    console.error(`api-error:${pathname} ${String(thrown?.stack ?? thrown)}`);
    out = error(500, "server_error", "The request could not be completed.");
  }
  return out;
}

export { sessionOf };
export const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const newId = (prefix) => prefix + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
export const nowIso = () => new Date().toISOString();
