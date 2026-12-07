import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CurrencyProvider } from "@/components/currency";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getDictionary } from "@/lib/dictionary";
import { isLocale, locales } from "@/lib/store";
import "../globals.css";

type LocaleParams = Promise<{ locale: string }>;
export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { title, description } = getDictionary(locale);
  return { title, description };
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: LocaleParams }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const messages = getDictionary(locale);

  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <body id="top">
        <a className="skip-link" href="#content">{messages.skip}</a>
        <CurrencyProvider locale={locale}>
          <SiteHeader locale={locale} />
          {children}
          <SiteFooter locale={locale} />
        </CurrencyProvider>
      </body>
    </html>
  );
}
