import Image from "next/image";
import { notFound } from "next/navigation";
import { Price } from "@/components/currency";
import { catalog, productImage, tryOnCategories, type Product } from "@/lib/catalog";
import { getDictionary } from "@/lib/dictionary";
import { isLocale, type Locale } from "@/lib/store";

function ProductCard({ product, locale }: { product: Product; locale: Locale }) {
  return (
    <article className="product-card">
      <Image src={productImage(product.id)} alt="" width={480} height={640} />
      <div className="product-caption">
        <h3>{product.name[locale]}</h3>
        <Price amounts={product.price} />
        <p>{product.color[locale]}</p>
      </div>
    </article>
  );
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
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
              <a className="button button-outline" href="#fitting">{m.heroSecondary}</a>
            </div>
          </div>
        </div>
        <figure className="hero-art">
          <Image src="/garments/campaign.svg" alt={m.heroImage} fill sizes="(max-width: 740px) 100vw, 52vw" preload />
          <figcaption className="eyebrow">{m.imageNote}</figcaption>
        </figure>
      </section>

      <section className="section-shell section-block" id="new" aria-labelledby="new-title">
        <div className="section-heading">
          <div><p className="eyebrow accent">{m.arrivalLabel}</p><h2 id="new-title">{m.arrivalTitle}</h2><p>{m.arrivalSubtitle}</p></div>
          <a className="editorial-link" href="#shop">{m.viewCatalog} <span aria-hidden="true">↗</span></a>
        </div>
        <div className="product-grid">{catalog.slice(0, 4).map((product) => <ProductCard key={product.id} product={product} locale={locale} />)}</div>
      </section>

      <section className="shop" id="shop" aria-labelledby="shop-title">
        <div className="section-shell section-block">
          <div className="section-heading"><div><p className="eyebrow accent">{m.shopLabel}</p><h2 id="shop-title">{m.shopTitle}</h2><p>{m.shopSubtitle}</p></div></div>
          <div className="category-grid">
            {tryOnCategories.map((category, index) => {
              const products = catalog.filter((product) => product.tryOnCategory === category);
              return <article className="category" key={category}><span className="eyebrow accent">0{index + 1}</span><h3>{m[category]}</h3><p>{products.length} {m.products}</p></article>;
            })}
          </div>
          <details className="catalog-preview">
            <summary>{m.preview} <span aria-hidden="true">({catalog.length})</span></summary>
            <div className="product-grid">{catalog.map((product) => <ProductCard key={product.id} product={product} locale={locale} />)}</div>
          </details>
        </div>
      </section>

      <section className="section-shell feature-grid" aria-label={m.edition}>
        <article className="feature lookbook" id="lookbook">
          <p className="eyebrow">{m.lookbookLabel}</p><h2>{m.lookbookTitle}</h2><p>{m.lookbookText}</p>
          <a className="editorial-link" href="#new">{m.backToCollection} <span aria-hidden="true">↗</span></a>
        </article>
        <article className="feature fitting" id="fitting">
          <p className="eyebrow accent">{m.fittingLabel}</p><h2>{m.fittingTitle}</h2><p>{m.fittingText}</p>
          <p className="eyebrow status-label">{m.demo}</p>
        </article>
      </section>
    </main>
  );
}
