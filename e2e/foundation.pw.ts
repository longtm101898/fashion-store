import { expect, test, type Locator, type Page } from "@playwright/test";

for (const [locale, copy] of [
  ["vi", {
    missing: "Không tìm thấy trang.", home: "Trang chủ", shop: "Cửa hàng", search: "Tìm kiếm", bag: "Giỏ hàng (0)",
    email: "Email nhận thư", save: "Lưu email", invalid: "Nhập địa chỉ email hợp lệ.", saved: "Đã lưu email trong trình duyệt này.",
    policy: "Vận chuyển · Đổi trả", policyBody: "Bạn có thể thử các bước đặt hàng", lookbook: "Về bộ sưu tập",
  }],
  ["en", {
    missing: "Page not found.", home: "Home", shop: "Shop", search: "Search", bag: "Bag (0)",
    email: "Email for ltm letters", save: "Save email", invalid: "Enter a valid email address.", saved: "Email saved in this browser.",
    policy: "Delivery · Returns", policyBody: "Try the checkout", lookbook: "Shop tops from the collection",
  }],
] as const) {
  test(`${locale}: header search submits to the filtered shop`, async ({ page }) => {
    await page.goto(`/${locale}`);
    await page.getByRole("button", { name: copy.search, exact: true }).click();
    const drawer = page.getByRole("dialog", { name: copy.search });
    const field = drawer.getByRole("searchbox");
    const product = locale === "vi" ? "Blazer dáng suông" : "Relaxed blazer";
    await field.fill(product);
    if (locale === "vi") await field.press("Enter");
    else await drawer.getByRole("button", { name: "View results in shop" }).click();
    await expect(drawer).toBeHidden();
    await expect(page).toHaveURL((url) => url.pathname === `/${locale}/shop` && url.searchParams.get("q") === product);
    const main = page.getByRole("main");
    await expect(main.getByRole("searchbox")).toHaveValue(product);
    await expect(main.getByRole("article")).toHaveCount(1);
    await expect(main.getByRole("heading", { name: product, exact: true })).toBeVisible();
  });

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
      await expect(page.locator('img[alt=""], img:not([alt])')).toHaveCount(0);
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

async function expectDialogWrap(page: Page, first: Locator, last: Locator) {
  await first.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(last).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
}

test("intermediate hero art contains the full illustration without changing the mobile or desktop fit", async ({ page }) => {
  await page.setViewportSize({ width: 845, height: 900 });
  await page.goto("/vi");
  const art = page.locator(".hero-art img");
  await expect(art).toHaveCSS("object-fit", "contain");
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await expect(art).toHaveCSS("object-fit", "cover");
  }
});

test("home to PDP transition never inserts empty headings and closed dialogs keep localized art", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ltm.cart", JSON.stringify({ state: { lines: [
      { productId: "brick-blazer", size: "M", color: "ink", quantity: 1 },
    ] }, version: 0 }));
    new MutationObserver(() => {
      if (Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6")).some((heading) => !heading.textContent?.trim())) {
        document.documentElement?.setAttribute("data-empty-headings", "1");
      }
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await page.goto("/vi");
  const cartImage = page.locator('.cart-drawer:not([open]) img');
  await expect(cartImage).toHaveAttribute("alt", "Blazer dáng suông — Đen mực");
  await page.locator('main a[href="/vi/shop/brick-blazer"]').click();
  await expect(page.getByRole("heading", { level: 1, name: "Blazer dáng suông" })).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("html")).not.toHaveAttribute("data-empty-headings", "1");
  await expect(cartImage).toHaveAttribute("alt", "Blazer dáng suông — Đen mực");
  await page.goto("/vi/shop");
  const product = page.locator(".shop-grid article").filter({ has: page.getByRole("heading", { name: "Blazer dáng suông", exact: true }) });
  await product.locator(".quick-view-button").click();
  await expect(page.locator(".quick-view[open] img")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator('.quick-view:not([open]) img')).toHaveAttribute("alt", "Blazer dáng suông — Đỏ gạch");
});

test("Escape focuses the wordmark when resizing hides the open menu's trigger", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en");
  const trigger = page.getByRole("button", { name: "Menu", exact: true, includeHidden: true });
  await trigger.click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu.getByRole("button", { name: "Close" })).toBeFocused();

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(trigger).toBeHidden();
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.getByRole("link", { name: "ltm · Home" })).toBeFocused();
});

test.describe("mobile drawer interactions", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce" });

  test("wheel and touch gestures on scrims cannot scroll the document", async ({ page }) => {
    await page.goto("/en");
    const input = await page.context().newCDPSession(page);
    const scroll = () => page.evaluate(() => window.scrollY);
    async function swipe(x: number) {
      await input.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: 650 }] });
      for (const y of [600, 525, 450, 375, 300]) {
        await input.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
      }
      await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    await page.locator(".hero h1").waitFor();
    await swipe(180);
    await expect.poll(scroll).toBeGreaterThan(0);
    for (const [name, x] of [["Menu", 375], ["Bag (0)", 15]] as const) {
      await page.getByRole("button", { name, exact: true }).click();
      const drawer = page.locator("dialog[open]");
      await expect(drawer).toBeVisible();
      const before = await scroll();
      await page.mouse.move(x, 650);
      await page.mouse.wheel(0, 400);
      await swipe(x);
      expect(await scroll()).toBe(before);
      await page.keyboard.press("Escape");
      await expect(drawer).toHaveCount(0);
    }
  });

  test("cart and menu reserve a tappable scrim and restore trigger focus", async ({ page }) => {
    await page.goto("/en");
    for (const [name, side] of [["Bag (0)", "left"], ["Menu", "right"]] as const) {
      const trigger = page.getByRole("button", { name, exact: true });
      await trigger.tap();
      const drawer = page.getByRole("dialog");
      await expect(drawer).toBeVisible();
      const gutter = await drawer.evaluate((element, side) => {
        const rect = element.getBoundingClientRect();
        return side === "left" ? rect.left : window.innerWidth - rect.right;
      }, side);
      expect(gutter).toBeGreaterThanOrEqual(48);
      await page.touchscreen.tap(side === "left" ? gutter / 2 : 390 - gutter / 2, 420);
      await expect(drawer).toBeHidden();
      await expect(trigger).toBeFocused();
    }
  });

  test("Escape hands focus back before the next activation, even in the same turn", async ({ page }) => {
    await page.goto("/en");
    for (const name of ["Bag (0)", "Menu"]) {
      const trigger = page.getByRole("button", { name, exact: true });
      const drawer = page.getByRole("dialog");
      await trigger.focus();
      await page.keyboard.press("Enter");
      await expect(drawer).toBeVisible();
      await trigger.evaluate((button: HTMLButtonElement) => {
        // Native focus restoration precedes the queued close event. Activate in that gap.
        button.addEventListener("focus", () => queueMicrotask(() => button.click()), { once: true });
      });
      await page.keyboard.press("Escape");
      await expect(drawer.getByRole("button", { name: "Close" })).toBeFocused();
      await page.keyboard.press("Escape");
      await page.keyboard.press("Enter");
      await expect(drawer).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
    }
  });

  test("Tab and Shift+Tab wrap inside drawers and quick view without stopping on the body", async ({ page }) => {
    await page.goto("/en/shop/brick-blazer");
    await page.getByRole("radio", { name: "M", exact: true }).press("Space");
    await page.getByRole("button", { name: "Add to cart" }).click();
    const drawer = page.getByRole("dialog");
    const close = drawer.getByRole("button", { name: "Close" });
    await expectDialogWrap(page, close, drawer.getByRole("link", { name: "View bag" }));
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expectDialogWrap(page, close, drawer.getByRole("link", { name: "Try on" }));
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Search", exact: true }).click();
    await drawer.getByRole("searchbox").fill("blazer");
    await expectDialogWrap(page, close, drawer.getByRole("link").last());
    await page.keyboard.press("Escape");

    await page.goto("/en/shop");
    await page.getByRole("button", { name: "Quick view: Relaxed blazer" }).click();
    await expectDialogWrap(page, close, drawer.getByRole("link").last());
  });
});
