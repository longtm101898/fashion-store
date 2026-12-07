import { notFound } from "next/navigation";
import { FittingRoom } from "@/components/fitting-room";
import { getProduct } from "@/lib/catalog";
import { getFittingCopy } from "@/lib/fitting-copy";
import { isLocale } from "@/lib/store";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ product?: string | string[] }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { title: `${getFittingCopy(locale).title} — ltm` };
}

export default async function FittingPage({ params, searchParams }: Props) {
  const [{ locale }, { product }] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const initial = typeof product === "string" ? getProduct(product) : undefined;
  return <FittingRoom key={initial?.id} locale={locale} initial={initial} />;
}
