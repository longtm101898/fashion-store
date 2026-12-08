"use client";

import { getCommerceCopy } from "@/lib/commerce-copy";
import { useCurrency } from "./currency";

export function CommerceSkeleton({ product = false }: { product?: boolean }) {
  const { locale } = useCurrency();
  const copy = getCommerceCopy(locale);
  return <main id="content" className="section-shell commerce-skeleton" aria-busy="true">
    <p role="status" className="sr-only">{copy.loading}</p>
    <div aria-hidden="true" className={product ? "pdp-layout" : ""}>
      {product && <div className="skeleton-block skeleton-art" />}
      <div>
        <div className="skeleton-block skeleton-heading" />
        <div className="skeleton-block skeleton-line" />
        {!product && <div className="product-grid skeleton-grid">
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="skeleton-block skeleton-art" />)}
        </div>}
      </div>
    </div>
  </main>;
}
