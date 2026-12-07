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

SEO URLs use `SITE_URL` at build time. Set it to the public origin or hostname (which defaults to HTTPS). If unset or blank, the build uses Netlify’s `URL` when available, otherwise `http://127.0.0.1:3029` for local preview. An invalid value produces a build warning and omits metadata that needs a public origin. The sitemap only lists storefront pages; cart, checkout and confirmation are marked `noindex`.

## Preview scope

- Home and a filterable 24-piece catalog at `/vi/shop` and `/en/shop`. Search opens the localized Shop results.
- Product detail pages have a gallery, color and size choices, and an approximate height/weight size suggestion. Measurements stay on the page and are never sent or saved.
- The cart drawer and cart page share the same browser-local bag. Checkout supports Vietnamese and international addresses, sample shipping fees, and mock VND/USD payment choices. A mock order clears the bag; contact and address details are not stored or sent. No payments, deliveries, or external services are used.
- The bilingual fitting room renders catalog illustrations on the chosen photo in the browser. On the first preview, it lazily loads the self-hosted [MediaPipe Pose Landmarker Lite model](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) and the Apache-2.0 MediaPipe Vision runtime; the isolated detector frame blocks off-site connections. If no reliable pose is available, the preview uses adjustable default anchors. Neither photos nor hashes are sent, and the PNG download is the rendered preview. This is not a generative try-on or a fit simulation. The standalone mock try-on API (`TRYON_MODE=mock`, also the default) is unchanged, but the fitting room no longer uses it or its quotas.
- Fitting-room sample: [Pexels photo 6311392](https://www.pexels.com/photo/6311392/), used under the [Pexels license](https://www.pexels.com/license/). The legacy mock API's after image is a local color edit of that sample. The self-hosted [pose model/model card](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite) is licensed under [Apache-2.0](public/fitting-room/pose/LICENSE).
- Newsletter signup is still a placeholder.
- Garment SVGs are original placeholders. Regenerate with `node scripts/generate-garments.mjs`. The bundled Newsreader and Be Vietnam Pro fonts are covered by `public/fonts/OFL.txt`.
