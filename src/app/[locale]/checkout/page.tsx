import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/checkout-form";
import { getCheckoutCopy } from "@/lib/checkout-copy";
import { isLocale } from "@/lib/store";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { title: `${getCheckoutCopy(locale).checkout} — ltm`, robots: { index: false } };
}

export default async function CheckoutPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <CheckoutForm locale={locale} />;
}
