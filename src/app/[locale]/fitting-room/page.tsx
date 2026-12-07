import { notFound } from "next/navigation";
import { FittingRoom } from "@/components/fitting-room";
import { getProduct, productColors } from "@/lib/catalog";
import { getFittingCopy } from "@/lib/fitting-copy";
import { storefrontMetadata } from "@/lib/seo";
import { isLocale } from "@/lib/store";
import { fittingPath } from "@/lib/try-on";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ product?: string | string[]; color?: string | string[] }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const copy = getFittingCopy(locale);
  return storefrontMetadata(locale, fittingPath, `${copy.title} — ltm`, copy.intro);
}

export default async function FittingPage({ params, searchParams }: Props) {
  const [{ locale }, { product, color }] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const initial = typeof product === "string" ? getProduct(product) : undefined;
  const alternate = !!initial && color === productColors(initial)[1].id;
  return <FittingRoom key={`${locale}:${initial?.id ?? ""}:${alternate}`} locale={locale} initial={initial} initialAlternate={alternate} />;
}
