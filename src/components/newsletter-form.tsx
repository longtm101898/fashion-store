"use client";

import { useId, useRef, useState } from "react";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/store";

export function NewsletterForm({ locale }: { locale: Locale }) {
  const messages = getDictionary(locale);
  const field = useRef<HTMLInputElement>(null);
  const id = useId();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"invalid" | "saved" | "unavailable" | null>(null);

  function save() {
    const input = field.current;
    if (!input) return;
    if (!input.validity.valid) {
      setStatus("invalid");
      input.focus();
      return;
    }
    try {
      localStorage.setItem("ltm.newsletter.email", input.value);
      setStatus("saved");
    } catch {
      setStatus("unavailable");
    }
  }

  return (
    <form className="newsletter-form" noValidate action={save}>
      <p id={`${id}-note`}>{messages.newsletterNote}</p>
      <label htmlFor={id}>{messages.newsletterEmail}</label>
      <div className="newsletter-fields">
        <input ref={field} id={id} name="email" type="email" autoComplete="email" spellCheck={false} required value={email}
          onChange={(event) => { setEmail(event.currentTarget.value); setStatus(null); }}
          aria-invalid={status === "invalid" || undefined}
          aria-describedby={`${id}-note${status === "invalid" ? ` ${id}-status` : ""}`} />
        <button type="submit" className="button newsletter-submit">{messages.newsletterSubmit}</button>
      </div>
      <p role="status" id={`${id}-status`}>{status === "invalid" ? messages.newsletterInvalid : status === "saved" ? messages.newsletterSaved : status === "unavailable" ? messages.newsletterUnavailable : null}</p>
    </form>
  );
}
