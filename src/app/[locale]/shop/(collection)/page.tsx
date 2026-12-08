import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopPanel } from "@/components/shop-panel";
import { getCommerceCopy } from "@/lib/commerce-copy";
import { storefrontMetadata } from "@/lib/seo";
import { readShopQuery } from "@/lib/shop";
import { isLocale } from "@/lib/store";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = getCommerceCopy(locale);
  return storefrontMetadata(locale, "/shop", `${copy.shopHeading} — ltm`, copy.shopDescription);
}

export default async function ShopPage({ params, searchParams }: Props) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const initial = readShopQuery(query);
  return <ShopPanel key={JSON.stringify(initial)} locale={locale} initial={initial} />;
}
