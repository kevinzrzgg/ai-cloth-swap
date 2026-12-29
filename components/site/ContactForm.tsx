"use client";

import { useState, type FormEvent } from "react";
import { uiStringsFor } from "@/lib/ui-strings";
import type { UiStrings } from "@/lib/ui-strings";

const KINDS = ["contactKindResult", "contactKindBilling", "contactKindPrivacy", "contactKindFeature", "contactKindOther"] as const;

/** The contact form: posts to the site's own Worker and says in the status line whether it was stored. */
export default function ContactForm({ language }: { language: string }) {
  const t: UiStrings = uiStringsFor(language);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!email || !message) {
      setInvalid(true);
      setStatus(t.contactInvalid);
      return;
    }
    setInvalid(false);
    setBusy(true);
    setStatus(t.contactSending);
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? "").trim(),
          email,
          message: `[${String(data.get("kind") ?? "")}] ${message}`,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { stored?: boolean };
      if (res.ok && body.stored) {
        setStatus(t.contactSent);
        form.reset();
      } else {
        setStatus(t.contactFailed);
      }
    } catch {
      setStatus(t.contactFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="acw-form" data-shipsite-contact noValidate onSubmit={submit}>
      <div className="acw-field">
        <label htmlFor="contact-kind">{t.contactKindLabel}</label>
        <div className="acw-select">
          <select id="contact-kind" name="kind">
            {KINDS.map((k) => <option key={k} value={t[k]}>{t[k]}</option>)}
          </select>
        </div>
      </div>
      <div className="acw-field">
        <label htmlFor="contact-email">{t.contactEmailLabel}</label>
        <input id="contact-email" name="email" type="email" autoComplete="email" required aria-invalid={invalid || undefined} />
      </div>
      <div className="acw-field">
        <label htmlFor="contact-name">{t.contactNameLabel}</label>
        <input id="contact-name" name="name" type="text" autoComplete="name" maxLength={120} />
      </div>
      <div className="acw-field">
        <label htmlFor="contact-message">{t.contactMessageLabel}</label>
        <textarea id="contact-message" name="message" rows={7} required maxLength={5000} aria-invalid={invalid || undefined} />
      </div>
      <button className="acw-button acw-button-lg acw-form-send" type="submit" aria-busy={busy}>{busy ? t.contactSending : t.contactSend}</button>
      <p className="acw-form-status" data-shipsite-status role="status" aria-live="polite">{status}</p>
      <p className="acw-form-note">{t.contactPrivacyNote}</p>
    </form>
  );
}
