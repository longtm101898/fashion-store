import { expect, test } from "@playwright/test";

for (const [locale, copy] of [
  ["vi", {
    missing: "Không tìm thấy trang.", home: "Trang chủ", shop: "Cửa hàng", search: "Tìm kiếm", bag: "Giỏ hàng (0)",
    email: "Email nhận thư", save: "Lưu email", invalid: "Nhập địa chỉ email hợp lệ.", saved: "Đã lưu email trong trình duyệt này.",
    policy: "Vận chuyển · Đổi trả", policyBody: "Bạn có thể thử các bước đặt hàng", lookbook: "Xem áo trong bộ sưu tập",
  }],
  ["en", {
    missing: "Page not found.", home: "Home", shop: "Shop", search: "Search", bag: "Bag (0)",
    email: "Email for ltm letters", save: "Save email", invalid: "Enter a valid email address.", saved: "Email saved in this browser.",
    policy: "Delivery · Returns", policyBody: "Try the checkout", lookbook: "Shop tops from the collection",
  }],
] as const) {
  test(`${locale}: editorial 404 uses the current locale and returns HTTP 404`, async ({ page }) => {
    for (const path of ["about", "shop/nonexistent-product"]) {
      const response = await page.goto(`/${locale}/${path}`);
      expect(response?.status()).toBe(404);
      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { name: copy.missing, level: 1 })).toBeVisible();
      await expect(main.getByRole("link", { name: copy.home })).toHaveAttribute("href", `/${locale}`);
      await expect(main.getByRole("link", { name: copy.shop })).toHaveAttribute("href", `/${locale}/shop`);
    }
  });

  test(`${locale}: footer validates and saves locally, and editorial links work`, async ({ page }) => {
    await page.goto(`/${locale}`);
    const footer = page.getByRole("contentinfo");
    const email = footer.getByLabel(copy.email);
    const save = footer.getByRole("button", { name: copy.save });
    await email.fill("not-an-email");
    await save.click();
    await expect(email).toBeFocused();
    await expect(footer.getByRole("status")).toHaveText(copy.invalid);
    await email.fill("reader@example.com");
    await save.click();
    await expect(footer.getByRole("status")).toHaveText(copy.saved);
    expect(await page.evaluate(() => localStorage.getItem("ltm.newsletter.email"))).toBe("reader@example.com");
    await footer.getByText(copy.policy, { exact: true }).click();
    await expect(footer.getByText(copy.policyBody, { exact: false })).toBeVisible();
    await page.getByRole("link", { name: copy.lookbook }).click();
    await expect(page).toHaveURL(`/${locale}/shop?category=tops`);
  });

  test(`${locale}: product artwork has localized alternatives and pages have one h1`, async ({ page }) => {
    for (const path of ["", "/shop", "/shop/brick-blazer", "/fitting-room?product=brick-blazer"]) {
      await page.goto(`/${locale}${path}`);
      const images = page.locator('main img[src^="/garments/"]:not([src$="/campaign.svg"])');
      expect(await images.count()).toBeGreaterThan(0);
      expect(await images.evaluateAll((items) => items.every((img) => /^.+ — .+$/.test(img.getAttribute("alt") ?? "")))).toBe(true);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator("h1, h2, h3, h4, h5, h6").filter({ hasText: /^\s*$/ })).toHaveCount(0);
    }
  });

  test(`${locale}: scrolled mobile drawers are solid and lock background scroll`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/${locale}`);
    await page.evaluate(() => window.scrollTo({ top: 500, behavior: "instant" }));
    const header = page.locator(".site-header");
    await expect(header).toHaveCSS("background-color", "rgb(247, 243, 235)");
    for (const button of ["Menu", copy.search, copy.bag]) {
      await header.getByRole("button", { name: button, exact: true }).click();
      const drawer = page.getByRole("dialog");
      await expect(drawer).toHaveCSS("background-color", "rgb(255, 252, 246)");
      await expect(drawer).toHaveCSS("opacity", "1");
      await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
      const position = await page.evaluate(() => window.scrollY);
      await page.mouse.move(380, 820);
      await page.mouse.wheel(0, 400);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(position);
      await page.keyboard.press("Escape");
      await expect(drawer).toBeHidden();
      await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
    }
  });
}
