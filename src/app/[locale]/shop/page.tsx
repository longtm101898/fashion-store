import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopPanel } from "@/components/shop-panel";
import { getCommerceCopy } from "@/lib/commerce-copy";
import { storefrontMetadata } from "@/lib/seo";
import { readCategory } from "@/lib/shop";
import { isLocale } from "@/lib/store";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string | string[]; category?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = getCommerceCopy(locale);
  return storefrontMetadata(locale, "/shop", `${copy.shopHeading} — ltm`, copy.shopDescription);
}

export default async function ShopPage({ params, searchParams }: Props) {
  const [{ locale }, { q, category }] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const query = typeof q === "string" ? q.trim().slice(0, 120) : "";
  return <ShopPanel key={JSON.stringify([query, category])} locale={locale} initialQuery={query} initialCategory={readCategory(typeof category === "string" ? category : undefined)} />;
}
