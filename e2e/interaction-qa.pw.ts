import { expect, test, type Page } from "@playwright/test";

const screens = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
const routes = ["", "/shop", "/shop/brick-blazer", "/fitting-room", "/cart", "/checkout", "/about"] as const;

async function screenshot(page: Page, name: string) {
  const directory = process.env.INTERACTION_SCREENSHOTS;
  if (directory) await page.screenshot({ path: `${directory}/${name}.png`, animations: "disabled" });
}

async function auditTargets(page: Page, modal = false) {
  const small = await page.evaluate((onlyModal) => {
    const root = onlyModal ? document.querySelector("dialog[open]")! : document;
    const hits = root.querySelectorAll<HTMLElement>("a[href], button, input, select, summary, textarea");
    return [...hits].flatMap((node) => {
      if (node.closest("[inert]") || node.matches(":disabled, [hidden], .skip-link:not(:focus)")) return [];
      if (node.closest("dialog:not([open])")) return [];
      const closed = node.closest("details:not([open])");
      if (closed && !closed.querySelector(":scope > summary")?.contains(node)) return [];
      const target = node instanceof HTMLInputElement && node.type === "radio" ? node.labels?.[0] ?? node : node;
      if (!target.getClientRects().length || getComputedStyle(target).visibility !== "visible") return [];
      const { width, height } = target.getBoundingClientRect();
      return width >= 43.99 && height >= 43.99 ? [] : [{ tag: node.tagName, text: node.getAttribute("aria-label") ?? node.textContent?.trim().slice(0, 45), width, height }];
    });
  }, modal);
  expect(small).toEqual([]);
}

for (const viewport of screens) {
  for (const locale of ["vi", "en"] as const) {
    for (const route of routes) {
      test(`${locale}${route || "/"} responsive QA at ${viewport.width}px`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.addInitScript(() => {
          localStorage.setItem("ltm.cart", JSON.stringify({ state: { lines: [{ productId: "brick-blazer", size: "M", color: "ink", quantity: 1 }] }, version: 0 }));
        });
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (msg) => {
          if (msg.type() !== "error" && !(msg.type() === "warning" && /hydration|React/i.test(msg.text()))) return;
          if (route === "/about" && msg.location().url.endsWith(`/${locale}/about`) && /404/.test(msg.text())) return;
          errors.push(msg.text());
        });
        const response = await page.goto(`/${locale}${route}`);
        expect(response?.status()).toBe(route === "/about" ? 404 : 200);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect(page.getByRole("button", { name: locale === "vi" ? "Giỏ hàng (1)" : "Bag (1)" })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
        await expect(page.locator('img[src*="/garments/"]:not([alt]), img[src*="/garments/"][alt=""]')).toHaveCount(0);
        await expect(page.locator(".site-header")).toHaveCSS("background-color", "rgb(247, 243, 235)");
        await auditTargets(page);
        if (route === "/shop/brick-blazer") {
          const main = page.getByRole("main");
          const purchase = main.locator(".pdp-purchase button[type=submit]");
          await expect(purchase).toHaveCSS("background-color", "rgb(157, 50, 42)");
          if (viewport.width === 390) {
            const sticky = main.locator(".sticky-purchase");
            await expect(sticky).toHaveAttribute("data-visible", "false");
            await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
            await expect(sticky).toHaveAttribute("data-visible", "true");
            await expect(sticky).toHaveCSS("transform", "none");
            await expect(sticky).toHaveCSS("background-color", "rgb(255, 252, 246)");
            await auditTargets(page);
            await screenshot(page, `${locale}-390-sticky`);
            await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
            await expect(sticky).toBeHidden();
          }
        }
        await screenshot(page, `${locale}-${viewport.width}-${route.replaceAll("/", "-").slice(1) || "home"}`);
        expect(errors).toEqual([]);
      });
    }
  }
}

test.describe("streamed commerce loading states", () => {
  test.use({ javaScriptEnabled: false });

  for (const [path, message] of [
    ["/en/shop", "Loading the collection…"],
    ["/vi/shop/brick-blazer", "Đang tải bộ sưu tập…"],
  ]) {
    test(`${path} exposes a localized status outside busy regions`, async ({ page }) => {
      await page.goto(path);
      const status = page.locator(".commerce-skeleton").getByRole("status");
      await expect(status).toHaveText(message);
      expect(await status.evaluate((region) => region.closest('[aria-busy="true"]'))).toBeNull();
    });
  }
});

test("Vietnamese overlays stay opaque and empty states offer recovery", async ({ page }) => {
  await page.setViewportSize(screens[1]);
  await page.goto("/vi");
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  await menu.click();
  const menuDrawer = page.getByRole("dialog", { name: "Menu" });
  await expect(menuDrawer).toHaveCSS("background-color", "rgb(255, 252, 246)");
  await expect(menuDrawer).toHaveCSS("transform", "none");
  await auditTargets(page, true);
  await screenshot(page, "vi-390-menu");
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await page.getByRole("button", { name: "Tìm kiếm" }).click();
  const search = page.getByRole("dialog", { name: "Tìm kiếm" });
  const input = search.getByRole("searchbox");
  await input.fill("zzzzzz");
  await expect(search.getByText("Không tìm thấy sản phẩm.")).toBeVisible();
  await screenshot(page, "vi-390-empty-search");
  await search.getByRole("button", { name: "Xoá bộ lọc" }).click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Giỏ hàng (0)" }).click();
  const bag = page.getByRole("dialog", { name: "Giỏ hàng" });
  await expect(bag).toHaveCSS("background-color", "rgb(255, 252, 246)");
  await expect(bag).toHaveCSS("transform", "none");
  await auditTargets(page, true);
  await screenshot(page, "vi-390-empty-cart-drawer");
  await expect(bag.getByRole("link", { name: "Tiếp tục mua sắm" })).toHaveAttribute("href", "/vi/shop");
  await page.goto("/vi/cart");
  await expect(page.getByRole("main").getByText("Giỏ hàng đang trống.")).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Tiếp tục mua sắm" })).toHaveAttribute("href", "/vi/shop");
});

test("variant pills respond to label edges, Space and native arrow navigation", async ({ page }) => {
  await page.goto("/en/shop/brick-blazer");
  const sizes = page.getByRole("group", { name: "Choose a size" });
  const small = sizes.getByRole("radio", { name: "S", exact: true });
  const medium = sizes.getByRole("radio", { name: "M", exact: true });
  await small.focus();
  await small.press("Space");
  await expect(small).toBeChecked();
  const pill = sizes.locator("label").filter({ has: page.getByRole("radio", { name: "S", exact: true }) }).locator("span");
  await expect(pill).toHaveCSS("outline-color", "rgb(157, 50, 42)");
  await expect(pill).toHaveCSS("outline-offset", "2px");
  await small.press("ArrowRight");
  await expect(medium).toBeChecked();
  await page.goto("/en/shop");
  const entry = page.getByRole("button", { name: "Quick view: Relaxed blazer" });
  await entry.click();
  const quick = page.getByRole("dialog", { name: "Relaxed blazer" });
  const quickSizes = quick.getByRole("group", { name: "Choose a size" });
  const swatch = quickSizes.locator("label").filter({ has: page.getByRole("radio", { name: "S", exact: true }) });
  await swatch.click({ position: { x: 4, y: 4 } });
  const quickSmall = quickSizes.getByRole("radio", { name: "S", exact: true });
  await expect(quickSmall).toBeChecked();
  await quickSmall.press("ArrowRight");
  await expect(quickSizes.getByRole("radio", { name: "M", exact: true })).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(entry).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(quick).toBeVisible();
  await expect(quickSizes.getByRole("radio", { name: "M", exact: true })).not.toBeChecked();
});
