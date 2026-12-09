import { expect, test } from "@playwright/test";

const configuredSite = process.env.SITE_URL?.trim();
const site = new URL(configuredSite
  ? configuredSite.includes("://") ? configuredSite : `https://${configuredSite}`
  : "http://127.0.0.1:3029").origin;
const product = "/shop/brick-blazer";

test("localized product pages expose matching offers, canonical URLs and social metadata", async ({ page, request }) => {
  for (const [locale, currency, price] of [["vi", "VND", 1290000], ["en", "USD", 52]] as const) {
    const path = `/${locale}${product}`;
    await page.goto(path);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", site + path);
    for (const [lang, target] of [["vi", "vi"], ["en", "en"], ["x-default", "vi"]]) {
      await expect(page.locator(`link[rel="alternate"][hreflang="${lang}"]`)).toHaveAttribute("href", `${site}/${target}${product}`);
    }
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", `${site}/social/ltm-collection.jpg`);
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", locale === "vi" ? "vi_VN" : "en_US");
    const main = page.getByRole("main");
    const raw = await main.locator('script[type="application/ld+json"]').textContent();
    await expect(main.locator(".product-identifiers")).toContainText("LTM-101");
    expect(JSON.parse(raw ?? "")).toMatchObject({
      "@type": "Product", sku: "LTM-101", offers: { priceCurrency: currency, price, url: site + path },
    });
  }

  const image = await request.get("/social/ltm-collection.jpg");
  expect(image.headers()["content-type"]).toContain("image/jpeg");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const path of ["/en/shop", "/en/fitting-room"]) {
    await page.goto(`${path}?product=brick-blazer`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", site + path);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", site + path);
    expect(sitemap).toContain(`<loc>${site + path}</loc>`);
  }
  expect(sitemap).toContain(`<loc>${site}/en${product}</loc>`);
  expect(sitemap).toContain(`<loc>${site}/vi${product}</loc>`);
  expect(sitemap).not.toMatch(/\/(?:cart|checkout)</);
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /api/");
  expect(robots).toContain(`Sitemap: ${site}/sitemap.xml`);
  await page.goto("/en/cart");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("the PDP secondary try-on action has a one-pixel ink outline", async ({ page }) => {
  await page.goto("/en/shop/brick-blazer");
  const tryOn = page.getByRole("main").getByRole("link", { name: "Try on online", exact: true });
  await expect(tryOn).toHaveCSS("border-top-color", "rgb(33, 29, 25)");
  await expect(tryOn).toHaveCSS("border-top-width", "1px");
  await expect(tryOn).toHaveCSS("border-top-style", "solid");
});

test("reduced motion keeps fabric inspection and dialog usable without animation", async ({ page }) => {
  await page.goto("/en/shop/brick-blazer");
  const gallery = page.getByRole("main").locator(".gallery-frame img");
  const bag = page.getByRole("dialog", { name: "Bag" });
  await expect(gallery).toHaveCSS("transition-duration", "0.24s");
  await page.getByRole("button", { name: "Bag (0)" }).click();
  await expect(bag).toHaveCSS("transition-duration", "0.24s, 0.24s, 0.24s");
  await page.keyboard.press("Escape");
  await expect(bag).toBeHidden();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(gallery).toHaveCSS("transition-duration", "0s");
  await page.getByRole("button", { name: "Fabric detail" }).click();
  const crop = page.locator(".fabric-crop");
  await expect(crop).toBeVisible();
  await expect(crop).toHaveCSS("transform", "none");
  await page.getByRole("button", { name: "Bag (0)" }).click();
  await expect(bag).toBeVisible();
  await expect(bag).toHaveCSS("transition-duration", "0s");
});
