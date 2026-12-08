import { expect, test, type Page } from "@playwright/test";
import { catalog } from "../src/lib/catalog";

async function capture(page: Page, name: string) {
  if (process.env.COMMERCE_SCREENSHOTS) await page.screenshot({ path: `${process.env.COMMERCE_SCREENSHOTS}/${name}.png` });
}

for (const [locale, filters, category, remove] of [
  ["vi", "Bộ lọc", "Áo", "Bỏ bộ lọc"],
  ["en", "Filters", "Tops", "Remove filter"],
] as const) {
  test(`${locale}: category and size deep links restore both chips and matching cards`, async ({ page }) => {
    await page.goto(`/${locale}/shop?category=tops&size=M`);
    const main = page.getByRole("main");
    await expect(main.locator(".shop-filters summary")).toHaveText(`${filters} (2)`);
    await expect(page.getByRole("button", { name: `${remove}: ${category}` })).toBeVisible();
    const size = page.getByRole("button", { name: `${remove}: M` });
    await expect(size).toBeVisible();
    await expect(main.locator(".shop-grid article h2")).toHaveText(catalog
      .filter((product) => product.tryOnCategory === "tops" && product.sizes.includes("M"))
      .map((product) => product.name[locale]));
    await size.click();
    await expect(page).toHaveURL(`/${locale}/shop?category=tops`);
    await page.reload();
    await expect(main.locator(".shop-filters summary")).toHaveText(`${filters} (1)`);
  });
}

test("all shop URL filters and sorting hydrate with the saved currency", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("ltm.currency")) localStorage.setItem("ltm.currency", "USD");
  });
  await page.goto("/vi/shop?q=blazer&category=tops&size=M&color=ink&min=50&max=55&sort=price-desc&ref=lookbook");
  const main = page.getByRole("main");
  const minimum = main.getByRole("spinbutton", { name: "Tối thiểu" });
  const maximum = main.getByRole("spinbutton", { name: "Tối đa" });
  await expect(main.locator(".shop-filters summary")).toHaveText("Bộ lọc (7)");
  await expect(minimum).toHaveValue("50");
  await expect(maximum).toHaveValue("55");
  await expect(page.getByLabel("Sắp xếp")).toHaveValue("price-desc");
  await expect(main.locator(".shop-grid article h2")).toHaveText(["Blazer dáng suông"]);
  const currency = page.locator(".currency-switch");
  await currency.click();
  await expect(minimum).toHaveValue("");
  await expect(page).toHaveURL((url) => !url.searchParams.has("min") && !url.searchParams.has("max"));
  await currency.click();
  await expect(minimum).toHaveValue("50");
  await expect(maximum).toHaveValue("55");
  await page.getByRole("button", { name: "Bỏ bộ lọc: Giá cao đến thấp" }).click();
  await expect(page.getByLabel("Sắp xếp")).toHaveValue("featured");
  await expect(page).toHaveURL((url) => url.searchParams.get("ref") === "lookbook"
    && url.searchParams.get("min") === "50" && !url.searchParams.has("sort"));
});

test("switching locales does not reinterpret a price bound in a different currency", async ({ page }) => {
  await page.goto("/en/shop?category=tops");
  const main = page.getByRole("main");
  const maximum = main.getByRole("spinbutton", { name: "Maximum" });
  await maximum.fill("55");
  await expect(page).toHaveURL((url) => url.searchParams.get("max") === "55" && url.searchParams.get("currency") === "USD");
  await page.reload();
  await expect(maximum).toHaveValue("55");
  expect(await page.evaluate(() => localStorage.getItem("ltm.currency"))).toBeNull();
  await page.getByRole("link", { name: "Switch language to Vietnamese" }).click();
  await expect(page).toHaveURL("/vi/shop?category=tops");
  await expect(main.getByRole("spinbutton", { name: "Tối đa" })).toHaveValue("");
  await expect(main.locator(".shop-filters summary")).toHaveText("Bộ lọc (1)");
  await expect(main.getByRole("heading", { name: "Blazer dáng suông", exact: true })).toBeVisible();
});

for (const width of [390, 1440]) {
  test(`Vietnamese collection, quick purchase and checkout at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto("/vi/shop");
    const main = page.getByRole("main");
    const filters = main.locator(".shop-filters");
    const filterTrigger = filters.locator("summary");
    const search = filters.getByRole("searchbox");
    const cards = main.locator(".shop-grid article");
    if (width === 390) {
      await expect(filters).not.toHaveAttribute("open");
      await expect(cards.nth(1).locator("img")).toBeInViewport({ ratio: 0.8 });
    } else {
      await expect(search).toBeVisible();
    }
    await capture(page, `${width}-shop`);
    if (width === 390) await filterTrigger.click();
    await search.fill("blazer");
    await filters.getByLabel("Danh mục").selectOption("tops");
    await expect(filterTrigger).toHaveText("Bộ lọc (2)");
    await page.getByRole("button", { name: "Bỏ bộ lọc: Áo" }).click();
    await expect(filterTrigger).toHaveText("Bộ lọc (1)");

    await page.goto("/vi/shop?q=zzzzzz");
    const empty = main.locator(".empty-results");
    for (const name of ["Áo", "Quần & chân váy", "Đầm liền"]) {
      await expect(empty.getByRole("link", { name, exact: true })).toBeVisible();
    }
    await capture(page, `${width}-empty`);
    await empty.getByRole("button", { name: "Xoá bộ lọc" }).click();
    await expect(page).toHaveURL(/\/vi\/shop$/);

    const blazer = cards.filter({ has: page.getByRole("heading", { name: "Blazer dáng suông", exact: true }) });
    const swatch = blazer.getByRole("group").getByRole("button").nth(1);
    const color = await swatch.getAttribute("aria-label");
    await swatch.click();
    await expect(blazer.getByRole("img", { name: `Blazer dáng suông — ${color}` })).toBeVisible();
    await blazer.getByRole("button", { name: "Xem nhanh: Blazer dáng suông" }).click();
    const quick = page.getByRole("dialog", { name: "Blazer dáng suông" });
    await expect(quick.getByRole("radio", { name: color! })).toBeChecked();
    await quick.getByRole("button", { name: "Thêm vào giỏ" }).click();
    await expect(quick.getByRole("alert")).toHaveText("Hãy chọn kích cỡ trước khi thêm vào giỏ.");
    await quick.getByRole("radio", { name: "M", exact: true }).press("Space");
    await capture(page, `${width}-quick`);
    await quick.getByRole("button", { name: "Thêm vào giỏ" }).click();

    const drawer = page.getByRole("dialog", { name: "Giỏ hàng" });
    await expect(quick).toBeHidden();
    await expect(drawer.getByRole("status").filter({ hasText: "Đã thêm vào giỏ." })).toBeVisible();
    await expect(drawer.getByText(`${color} · M`)).toBeVisible();
    await expect(drawer.getByRole("progressbar")).toHaveAttribute("value", "1290000");
    await expect(drawer.getByText(/210\.000/)).toBeVisible();
    const increase = drawer.getByRole("button", { name: "Tăng số lượng" });
    expect((await increase.boundingBox())?.width).toBeGreaterThanOrEqual(44);
    await increase.click();
    await expect(drawer.locator(".order-qty output")).toHaveText("2");
    await expect(drawer.locator(".order-totals")).toContainText("2.580.000");
    await expect(drawer.getByRole("progressbar")).toHaveAttribute("value", "1500000");
    await drawer.getByRole("button", { name: "Giảm số lượng" }).click();
    await expect(drawer.locator(".order-totals")).toContainText("1.290.000");
    await increase.click();
    await capture(page, `${width}-drawer`);
    await drawer.locator(".promo-code summary").click();
    const code = drawer.getByRole("textbox", { name: "Mã ưu đãi" });
    await code.fill("invalid");
    await code.press("Enter");
    await expect(drawer.getByText("Mã không hợp lệ. Hãy thử LTM10.")).toBeVisible();
    await code.fill("LTM10");
    await code.press("Enter");
    await expect(drawer.getByText("Đã áp dụng LTM10. Giảm 10% tiền sản phẩm.")).toBeVisible();
    await expect(drawer.locator(".order-total")).toContainText("2.322.000");
    await drawer.getByRole("link", { name: "Xem giỏ hàng" }).click();
    await expect(page.getByRole("main").getByRole("progressbar")).toHaveAttribute("value", "1500000");
    await expect(page.getByRole("main").locator(".order-total")).toContainText("2.322.000");
    await page.getByRole("link", { name: "Thanh toán", exact: true }).click();
    await expect(page).toHaveURL(/\/vi\/checkout$/);
    await page.reload();
    await expect(page.getByRole("radio", { name: /Giao hàng tiêu chuẩn.*Miễn phí/ })).toBeChecked();
    const summary = page.locator(".order-summary");
    await expect(summary.locator(".order-total")).toContainText("2.322.000");
    await summary.getByText("Mã ưu đãi · LTM10", { exact: true }).click();
    await expect(summary.getByText("Đã áp dụng LTM10. Giảm 10% tiền sản phẩm.")).toBeVisible();
    await summary.scrollIntoViewIfNeeded();
    await capture(page, `${width}-checkout`);
    await page.getByRole("button", { name: "Giỏ hàng (2)" }).click();
    await drawer.getByRole("button", { name: /^Xoá:/ }).click();
    await expect(drawer.getByText("Giỏ hàng đang trống.")).toBeVisible();
  });

  test(`Vietnamese PDP sizing and purchase at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto("/vi/shop/brick-blazer");
    const main = page.getByRole("main");
    const primary = main.locator(".pdp-purchase").getByRole("button", { name: "Thêm vào giỏ" });
    const sticky = main.locator(".sticky-purchase");
    await expect(main.locator(".gallery-frame")).toHaveCSS("aspect-ratio", "3 / 4");
    await page.getByRole("button", { name: "Cận chất liệu", exact: true }).click();
    await expect(main.locator(".fabric-inspection")).toContainText("265 g/m²");
    await capture(page, `${width}-fabric`);
    await main.getByText("Phom dáng & Số đo", { exact: true }).click();
    await main.getByText("Hướng dẫn chọn cỡ", { exact: true }).click();
    const table = page.getByRole("table");
    await expect(table.getByRole("rowheader")).toHaveText(["S", "M", "L", "XL"]);
    await expect(main.locator(".related-products article")).toHaveCount(4);
    await capture(page, `${width}-sizes`);
    await primary.scrollIntoViewIfNeeded();
    await expect(primary).toHaveCSS("background-color", "rgb(157, 50, 42)");
    await expect(sticky).toBeHidden();
    await main.locator(".pdp-purchase").getByRole("button", { name: "Tăng số lượng" }).click();
    if (width === 390) {
      await main.locator(".related-products").scrollIntoViewIfNeeded();
      await expect(sticky).toBeVisible();
      await expect(sticky).toHaveCSS("z-index", "35");
      await expect(sticky).toHaveCSS("background-color", "rgb(255, 252, 246)");
      await expect(sticky).toContainText("Chọn cỡ");
      await sticky.getByRole("button").click();
      await expect(main.getByText("Hãy chọn kích cỡ trước khi thêm vào giỏ.")).toBeVisible();
    }
    await page.getByRole("radio", { name: "M", exact: true }).press("Space");
    if (width === 390) {
      await main.locator(".related-products").scrollIntoViewIfNeeded();
      await expect(sticky).toContainText("Kích cỡ: M");
      await capture(page, "390-sticky");
      await sticky.getByRole("button").click();
    } else {
      await capture(page, "1440-pdp");
      await primary.click();
    }
    await expect(page.getByRole("dialog", { name: "Giỏ hàng" }).locator(".order-totals")).toContainText("2.580.000");
  });
}

for (const entry of ["card", "quick view"] as const) {
  test(`the ${entry} carries the alternate color through PDP purchase`, async ({ page }) => {
    await page.goto("/en/shop");
    const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Relaxed blazer", exact: true }) });
    if (entry === "card") {
      await card.getByRole("button", { name: "Ink", exact: true }).click();
      await card.getByRole("link").click();
    } else {
      await card.getByRole("button", { name: "Quick view: Relaxed blazer" }).click();
      const preview = page.getByRole("dialog", { name: "Relaxed blazer" });
      await preview.getByRole("radio", { name: "Ink", exact: true }).press("Space");
      await preview.getByRole("link", { name: "View details" }).click();
    }
    await expect(page.getByRole("heading", { name: "Relaxed blazer", exact: true, level: 1 })).toBeVisible();
    await expect(page).toHaveURL(/\/en\/shop\/brick-blazer\?color=ink$/);
    await expect(page.getByRole("radio", { name: "Ink", exact: true })).toBeChecked();
    await expect(page.locator(".gallery-frame").getByRole("img")).toHaveAttribute("alt", "Relaxed blazer — Ink");
    await page.getByRole("radio", { name: "M", exact: true }).press("Space");
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByRole("dialog", { name: "Bag" }).getByText("Ink · M", { exact: true })).toBeVisible();
  });
}

test("PDP swatch updates survive reloading and switching languages", async ({ page }) => {
  await page.goto("/en/shop/brick-blazer?color=ink&ref=lookbook");
  await expect(page.getByRole("radio", { name: "Ink", exact: true })).toBeChecked();
  const size = page.getByRole("radio", { name: "M", exact: true });
  await size.press("Space");
  await page.getByRole("radio", { name: "Brick red", exact: true }).press("Space");
  await expect(page).toHaveURL((url) => url.searchParams.get("color") === "brick-red" && url.searchParams.get("ref") === "lookbook");
  await expect(size).toBeChecked();
  await page.reload();
  await expect(page.getByRole("radio", { name: "Brick red", exact: true })).toBeChecked();
  await page.getByRole("radio", { name: "Ink", exact: true }).press("Space");
  const language = page.getByRole("link", { name: "Switch language to Vietnamese" });
  await expect(language).toHaveAttribute("href", /\/vi\/shop\/brick-blazer\?color=ink&ref=lookbook$/);
  await language.click();
  await expect(page.getByRole("radio", { name: "Đen mực", exact: true })).toBeChecked();
});

test("English and USD preserve promo, delivery and totals", async ({ page }) => {
  await page.goto("/en/shop?q=zzzzzz");
  await page.locator(".empty-results").getByRole("button", { name: "Clear filters" }).click();
  await page.getByRole("button", { name: "Quick view: Relaxed blazer" }).click();
  const quick = page.getByRole("dialog", { name: "Relaxed blazer" });
  await quick.getByRole("radio", { name: "M", exact: true }).press("Space");
  await quick.getByRole("button", { name: "Add to cart" }).click();
  const drawer = page.getByRole("dialog", { name: "Bag" });
  await expect(drawer.getByText(/Add \$8.00/)).toBeVisible();
  await drawer.getByRole("button", { name: "Increase quantity" }).click();
  await expect(drawer.getByRole("progressbar")).toHaveAttribute("max", "60");
  await drawer.getByRole("link", { name: "Checkout" }).click();
  await page.getByLabel("Destination").selectOption("vn");
  await expect(page.getByRole("radio", { name: /Standard delivery.*Free/ })).toBeChecked();
  await page.getByRole("main").locator(".promo-code summary").click();
  const summary = page.locator(".order-summary");
  const input = summary.getByRole("textbox", { name: "Promo code" });
  await input.fill("wrong");
  await input.press("Enter");
  await expect(page.getByText("This code is not valid. Try LTM10.")).toBeVisible();
  await input.fill("ltm10");
  await input.press("Enter");
  await expect(summary.locator(".order-total")).toContainText("$93.60");
  await expect(summary.getByText("LTM10 applied. 10% off merchandise.")).toBeVisible();
  await page.getByLabel("Destination").selectOption("international");
  await expect(summary.locator(".order-total")).toContainText("$105.60");
  await capture(page, "en-usd-checkout");
});
