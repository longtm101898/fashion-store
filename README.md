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
```

## Preview scope

- Home, navigation, search over sample products, and a 24-piece catalog in `src/data/catalog.json`.
- Garment SVGs are original placeholders. Regenerate with `node scripts/generate-garments.mjs`. The bundled Newsreader and Be Vietnam Pro fonts are covered by `public/fonts/OFL.txt`.
- Product detail, cart/checkout, newsletter signup and the simulated fitting flow are not implemented yet. No photo upload or external services are used.
