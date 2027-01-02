"use client";

import { useEffect } from "react";
import { uiStringsFor } from "@/lib/ui-strings";

/**
 * One reload when a hashed chunk from the page's deploy is gone — only while
 * the visitor has not yet touched the page (input, change, paste, drop, a
 * press), so there is nothing to lose. After that first interaction the
 * failure shows a visible error instead: photos, edits and results stay, and
 * a Reload button retries deliberately. The reload-once flag stops a loop on
 * a second failure. (A client component, not an inline script: the admission
 * check refuses raw script tags in authored JSX.)
 */
export default function ChunkGuard({ language }: { language: string }) {
  useEffect(() => {
    const t = uiStringsFor(language);
    const key = `shipsite-chunk-reload:${location.pathname}`;
    const touchEvents = ["input", "change", "paste", "drop", "click", "keydown", "submit"] as const;
    let touched = false;
    let said = false;
    const mark = () => { touched = true; };

    function say() {
      if (said || document.getElementById("shipsite-chunk-error")) return;
      said = true;
      const host = document.createElement("div");
      host.id = "shipsite-chunk-error";
      host.setAttribute("role", "alert");
      host.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483647;background:#7f1d1d;color:#fff;padding:12px 16px;border-radius:12px;font:500 14px/1.5 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35);max-width:520px";
      host.textContent = t.chunkErrorKeep;
      const retry = document.createElement("button");
      retry.type = "button";
      retry.style.cssText = "margin-left:10px;background:#fff;color:#7f1d1d;border:0;border-radius:8px;padding:6px 14px;font:600 13px system-ui,sans-serif;cursor:pointer";
      retry.textContent = t.chunkRetry;
      retry.addEventListener("click", () => location.reload());
      host.appendChild(retry);
      document.body.appendChild(host);
    }

    function fail() {
      if (said) return;
      if (!touched && !sessionStorage.getItem(key)) {
        try { sessionStorage.setItem(key, "1"); } catch { /* private mode */ }
        location.reload();
        return;
      }
      say();
    }

    // Path 1: the script element for a hashed chunk fails to load.
    const onScriptError = (event: Event) => {
      const target = event.target as HTMLScriptElement | null;
      if (target && target.tagName === "SCRIPT" && /\/_next\/static\//.test(target.src || "")) fail();
    };
    // Path 2: webpack's dynamic import rejects with ChunkLoadError.
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = String(event.reason?.message ?? event.reason ?? "");
      if (/ChunkLoadError|Loading chunk|Loading CSS chunk/i.test(reason)) fail();
    };

    touchEvents.forEach((n) => addEventListener(n, mark, true));
    addEventListener("error", onScriptError, true);
    addEventListener("unhandledrejection", onRejection);
    return () => {
      touchEvents.forEach((n) => removeEventListener(n, mark, true));
      removeEventListener("error", onScriptError, true);
      removeEventListener("unhandledrejection", onRejection);
    };
  }, [language]);
  return null;
}
