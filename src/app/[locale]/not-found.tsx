"use client";

import Link from "next/link";
import { useCurrency } from "@/components/currency";
import { getDictionary } from "@/lib/dictionary";

export default function NotFound() {
  const { locale } = useCurrency();
  const messages = getDictionary(locale);

  return (
    <main className="section-shell not-found" id="content" tabIndex={-1}>
      <p className="eyebrow accent">ltm / 404</p>
      <h1>{messages.notFoundTitle}</h1>
      <p>{messages.notFoundText}</p>
      <div className="hero-actions">
        <Link className="button button-primary" href={`/${locale}`}>{messages.home}</Link>
        <Link className="button button-outline" href={`/${locale}/shop`}>{messages.shop}</Link>
      </div>
    </main>
  );
}
