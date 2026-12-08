import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/product-card";
import { catalog, tryOnCategories } from "@/lib/catalog";
import { getDictionary } from "@/lib/dictionary";
import { storefrontMetadata } from "@/lib/seo";
import { isLocale } from "@/lib/store";
import { fittingPath } from "@/lib/try-on";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { title, description } = getDictionary(locale);
  return storefrontMetadata(locale, "", title, description);
}

export default async function Home({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const m = getDictionary(locale);

  return (
    <main id="content" tabIndex={-1}>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <div className="hero-copy-inner">
            <p className="eyebrow accent"><span className="thread" aria-hidden="true" />{m.edition}</p>
            <h1 id="hero-title">{m.heroFirst}<br />{m.heroSecond}</h1>
            <p className="hero-description">{m.heroDescription}</p>
            <div className="hero-actions">
              <a className="button button-primary" href="#new">{m.heroPrimary} <span aria-hidden="true">↗</span></a>
              <Link className="button button-outline" href={`/${locale}${fittingPath}`}>{m.heroSecondary}</Link>
            </div>
          </div>
        </div>
        <figure className="hero-art">
          <Image src="/garments/campaign.svg" alt={m.heroImage} fill loading="eager" fetchPriority="high" />
          <figcaption className="eyebrow">{m.imageNote}</figcaption>
        </figure>
      </section>

      <section className="section-shell section-block" id="new" aria-labelledby="new-title">
        <div className="section-heading">
          <div><p className="eyebrow accent">{m.arrivalLabel}</p><h2 id="new-title">{m.arrivalTitle}</h2><p>{m.arrivalSubtitle}</p></div>
          <Link className="editorial-link" href={`/${locale}/shop`}>{m.viewCatalog} <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="product-grid">{catalog.slice(0, 4).map((product) => <ProductCard key={product.id} product={product} locale={locale} />)}</div>
      </section>

      <section className="shop" id="shop" aria-labelledby="shop-title">
        <div className="section-shell section-block">
          <div className="section-heading"><div><p className="eyebrow accent">{m.shopLabel}</p><h2 id="shop-title">{m.shopTitle}</h2><p>{m.shopSubtitle}</p></div></div>
          <div className="category-grid">
            {tryOnCategories.map((category, index) => {
              const products = catalog.filter((product) => product.tryOnCategory === category);
              return <Link className="category category-link" key={category} href={`/${locale}/shop?category=${category}`}><span className="eyebrow accent">0{index + 1}</span><h3>{m[category]}</h3><p>{products.length} {m.products}</p></Link>;
            })}
          </div>
        </div>
      </section>

      <section className="section-shell feature-grid" aria-label={m.edition}>
        <article className="feature lookbook" id="lookbook">
          <p className="eyebrow">{m.lookbookLabel}</p><h2>{m.lookbookTitle}</h2><p>{m.lookbookText}</p>
          <Link className="editorial-link" href={`/${locale}/shop?category=tops`}>{m.lookbookShop} <span aria-hidden="true">↗</span></Link>
        </article>
        <article className="feature fitting" id="fitting">
          <p className="eyebrow accent">{m.fittingLabel}</p><h2>{m.fittingTitle}</h2><p>{m.fittingText}</p>
          <Link className="editorial-link" href={`/${locale}${fittingPath}`}>{m.heroSecondary} <span aria-hidden="true">↗</span></Link>
        </article>
      </section>
    </main>
  );
}
