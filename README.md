# ltm fashion store

A bilingual fashion storefront preview built with Next.js App Router, TypeScript and Tailwind CSS. Vietnamese is the default (`/` redirects to `/vi`); English is at `/en`. Shoppers can change VND/USD separately from the language. Prices are sample amounts in each currency, not live exchange conversions.

## Run locally

Use Node.js 24 and npm:

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). To run the same checks as CI:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

## Preview scope

- Home and a filterable 24-piece catalog at `/vi/shop` and `/en/shop`. Search opens the localized Shop results.
- Product detail pages have a gallery, color and size choices, and an approximate height/weight size suggestion. Measurements stay on the page and are never sent or saved.
- The cart drawer and cart page share the same browser-local bag. Checkout supports Vietnamese and international addresses, sample shipping fees, and mock VND/USD payment choices. A mock order clears the bag; contact and address details are not stored or sent. No payments, deliveries, or external services are used.
- Newsletter signup and the simulated fitting flow are still placeholders.
- Garment SVGs are original placeholders. Regenerate with `node scripts/generate-garments.mjs`. The bundled Newsreader and Be Vietnam Pro fonts are covered by `public/fonts/OFL.txt`.
