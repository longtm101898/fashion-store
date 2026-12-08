import Image from "next/image";
import Link from "next/link";
import { productAlt, productImage, type Product } from "@/lib/catalog";
import { getCommerceCopy } from "@/lib/commerce-copy";
import type { Locale } from "@/lib/store";
import { Price } from "./currency";

export function ProductCard({ product, locale, heading: Heading = "h3", onQuickView }: {
  product: Product; locale: Locale; heading?: "h2" | "h3"; onQuickView?: (product: Product) => void;
}) {
  const copy = getCommerceCopy(locale);
  const name = product.name[locale];
  return (
    <article className="product-card">
      <Link className="product-link" href={`/${locale}/shop/${product.id}`}>
        <div className="product-art"><Image src={productImage(product.id)} alt={productAlt(product, locale)} width={480} height={640} /></div>
        <div className="product-caption">
          <Heading>{name}</Heading>
          <Price amounts={product.price} />
          <p>{product.color[locale]}</p>
        </div>
      </Link>
      {onQuickView && <button type="button" className="quick-view-button" aria-haspopup="dialog" aria-label={`${copy.quickView}: ${name}`} onClick={() => onQuickView(product)}>{copy.quickView} <span aria-hidden="true">↗</span></button>}
    </article>
  );
}
