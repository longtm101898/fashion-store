import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/product-card";
import { ProductDetails } from "@/components/product-details";
import { catalog, getProduct, productColors, relatedProducts } from "@/lib/catalog";
import { getCommerceCopy } from "@/lib/commerce-copy";
import { getDictionary } from "@/lib/dictionary";
import { productDescription, productStructuredData, storefrontMetadata } from "@/lib/seo";
import { isLocale } from "@/lib/store";

type Props = { params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ color?: string | string[] }> };

export function generateStaticParams() {
  return catalog.map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const product = getProduct(id);
  if (!isLocale(locale) || !product) notFound();
  return storefrontMetadata(locale, `/shop/${id}`, `${product.name[locale]} — ltm`, productDescription(product, locale));
}

export default async function ProductPage({ params, searchParams }: Props) {
  const [{ locale, id }, { color }] = await Promise.all([params, searchParams]);
  const product = getProduct(id);
  if (!isLocale(locale) || !product) notFound();
  const initialColor = Math.max(0, productColors(product).findIndex((option) => option.id === color));
  const copy = getCommerceCopy(locale);
  const dictionary = getDictionary(locale);
  const structuredData = productStructuredData(product, locale);

  return (
    <main className="commerce-page product-page section-shell" id="content" tabIndex={-1}>
      {structuredData && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />}
      <nav className="breadcrumbs" aria-label={dictionary.menu}>
        <Link href={`/${locale}`}>{dictionary.home}</Link><span aria-hidden="true">/</span>
        <Link href={`/${locale}/shop`}>{dictionary.shop}</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{product.name[locale]}</span>
      </nav>
      <ProductDetails key={`${id}:${initialColor}`} product={product} locale={locale} initialColor={initialColor} />
      <section className="related-products" aria-labelledby="related-title">
        <div className="section-heading"><div><p className="accent eyebrow">{dictionary.shop}</p><h2 id="related-title">{copy.related}</h2></div><Link className="editorial-link" href={`/${locale}/shop`}>{dictionary.viewCatalog} <span aria-hidden="true">↗</span></Link></div>
        <div className="product-grid">{relatedProducts(product).map((related) => <ProductCard key={related.id} product={related} locale={locale} />)}</div>
      </section>
    </main>
  );
}
