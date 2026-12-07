import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderHeading } from "@/components/cart-view";
import { getCheckoutCopy } from "@/lib/checkout-copy";
import { orderIdPattern } from "@/lib/order";
import { isLocale } from "@/lib/store";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ order?: string | string[] }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { title: `${getCheckoutCopy(locale).confirmation} — ltm`, robots: { index: false } };
}

export default async function ConfirmationPage({ params, searchParams }: Props) {
  const [{ locale }, { order }] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const copy = getCheckoutCopy(locale);
  const id = typeof order === "string" && orderIdPattern.test(order) ? order : null;
  return <main id="content" tabIndex={-1} className="section-shell order-page">
    <section className="order-confirmation" aria-labelledby="order-title">
      <OrderHeading title={id ? copy.confirmation : copy.noOrder} />
      {id && <>
        <dl className="order-ticket"><dt>{copy.orderId}</dt><dd>{id}</dd></dl>
        <p>{copy.thanks}</p>
      </>}
      <Link className="button button-primary" href={`/${locale}/shop`}>{copy.continueShop}</Link>
    </section>
  </main>;
}
