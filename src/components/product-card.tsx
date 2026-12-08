"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { productAlt, productColors, productImage, productPath, type Product } from "@/lib/catalog";
import { getCommerceCopy } from "@/lib/commerce-copy";
import type { Locale } from "@/lib/store";
import { Price } from "./currency";

export function ProductCard({ product, locale, heading: Heading = "h3", onQuickView }: {
  product: Product; locale: Locale; heading?: "h2" | "h3"; onQuickView?: (product: Product, color: number) => void;
}) {
  const copy = getCommerceCopy(locale);
  const name = product.name[locale];
  const [color, setColor] = useState(0);
  const colors = productColors(product);
  return (
    <article className="product-card">
      <Link className="product-link" href={productPath(locale, product, color)}>
        <div className="product-art"><Image src={productImage(product.id, color > 0)} alt={productAlt(product, locale, color > 0)} width={480} height={640} /></div>
        <div className="product-caption">
          <Heading>{name}</Heading>
          <Price amounts={product.price} />
          <p>{colors[color].name[locale]}</p>
        </div>
      </Link>
      <div className="card-swatches" role="group" aria-label={`${copy.color}: ${name}`}>
        {colors.map((option, index) => <button key={option.id} type="button" aria-label={option.name[locale]} aria-pressed={color === index}
          onClick={() => setColor(index)}><span style={{ backgroundColor: option.tone }} /></button>)}
      </div>
      {onQuickView && <button type="button" className="quick-view-button" aria-haspopup="dialog" aria-label={`${copy.quickView}: ${name}`} onClick={() => onQuickView(product, color)}>{copy.quickView} <span aria-hidden="true">↗</span></button>}
    </article>
  );
}
