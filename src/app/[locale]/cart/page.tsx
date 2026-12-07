import { notFound } from "next/navigation";
import { CartView } from "@/components/cart-view";
import { getCheckoutCopy } from "@/lib/checkout-copy";
import { isLocale } from "@/lib/store";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { title: `${getCheckoutCopy(locale).viewCart} — ltm`, robots: { index: false } };
}

export default async function CartPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <CartView locale={locale} />;
}
