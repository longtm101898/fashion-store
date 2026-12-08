import { expect, test } from "@playwright/test";
import { scrollAtHeadingMount } from "./scroll-landing";

test("home to mock confirmation, with cart and checkout validation", async ({ page }) => {
  await page.goto("/vi");
  await page.locator(".desktop-nav").getByRole("link", { name: "Cửa hàng" }).click();
  await page.getByRole("link", { name: "Blazer dáng suông" }).click();
  await page.getByRole("radio", { name: "M", exact: true }).press("Space");
  const add = page.getByRole("button", { name: "Thêm vào giỏ" });
  await add.click();

  const drawer = page.getByRole("dialog", { name: "Giỏ hàng" });
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).not.toBeVisible();
  await expect(add).toBeFocused();
  await page.getByRole("button", { name: "Giỏ hàng (1)" }).click();
  await drawer.getByRole("link", { name: "Xem giỏ hàng" }).click();
  await page.getByRole("button", { name: "Tăng số lượng" }).click();
  await expect(page.getByRole("main").locator(".order-totals")).toContainText("2.580.000");
  await page.getByRole("button", { name: "Giảm số lượng" }).click();
  await expect(page.getByRole("main").locator(".order-totals")).toContainText("1.290.000");
  await page.getByRole("link", { name: "Thanh toán", exact: true }).click();

  const place = page.getByRole("button", { name: "Đặt hàng giả lập" });
  await place.click();
  await expect(page.getByRole("group", { name: "Kiểm tra các trường được đánh dấu trước khi đặt hàng." })).toBeFocused();
  await expect(page.getByLabel("Địa chỉ email")).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Họ và tên").fill("Khách Mẫu");
  const email = page.getByLabel("Địa chỉ email");
  const phone = page.getByLabel("Số điện thoại");
  await email.fill("invalid");
  await phone.fill("123");
  await place.click();
  await expect(email).toHaveAccessibleDescription("Hãy nhập địa chỉ email hợp lệ.");
  await expect(phone).toHaveAccessibleDescription("Hãy nhập số điện thoại có từ 7 đến 15 chữ số.");
  await email.fill("example@example.com");
  await phone.fill("0900000000");
  await page.getByLabel("Số nhà, tên đường").fill("01 Đường Mẫu");
  await page.getByLabel("Phường / xã").fill("Phường Mẫu");
  await page.getByLabel("Tỉnh / thành phố").fill("Hà Nội");
  await page.getByRole("radio", { name: /Giao hàng nhanh/ }).check();
  await expect(page.locator(".order-total")).toContainText("1.350.000");
  await expect(page.getByRole("radio", { name: "Thanh toán khi nhận hàng (COD)" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "VNPay" })).toBeVisible();
  await page.getByRole("radio", { name: "MoMo" }).check();
  await place.click();
  await expect(page.getByRole("heading", { name: "Đã xác nhận đơn hàng." })).toBeVisible();
  await expect(page.locator(".order-ticket dd")).toHaveText(/^LTM-[A-F0-9]{8}$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Đã xác nhận đơn hàng." })).toBeVisible();
  await page.getByRole("button", { name: "Giỏ hàng (0)" }).click();
  await expect(drawer.getByText("Giỏ hàng đang trống.")).toBeVisible();
});

test("USD checkout shows international shipping and card only; cart can remove a variant", async ({ page }) => {
  await page.goto("/en/shop/brick-blazer");
  await page.getByRole("radio", { name: "M", exact: true }).press("Space");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("dialog", { name: "Bag" }).getByRole("link", { name: "Checkout" }).click();
  await expect(page.getByLabel("Destination")).toHaveValue("international");
  await expect(page.getByLabel("Country", { exact: true })).toBeVisible();
  await expect(page.getByRole("radio", { name: /International tracked delivery/ })).toBeChecked();
  await expect(page.getByRole("group", { name: "Payment method (USD)" }).getByRole("radio")).toHaveCount(1);
  await expect(page.getByRole("radio", { name: "Card / Stripe" })).toBeChecked();
  await expect(page.locator(".order-total")).toContainText("$64.00");
  await page.getByRole("link", { name: "View bag" }).click();
  await page.getByRole("button", { name: /Remove: Relaxed blazer/ }).click();
  await expect(page.getByRole("main").getByText("Your bag is empty.")).toBeVisible();
});

test("cart items sync across tabs while opening the drawer does not write to storage", async ({ page, context }) => {
  const other = await context.newPage();
  await Promise.all([page.goto("/en/shop/brick-blazer"), other.goto("/en/shop/brick-blazer")]);
  await page.getByRole("radio", { name: "M", exact: true }).press("Space");
  await page.getByRole("button", { name: "Add to cart" }).click();
  const bag = other.getByRole("button", { name: "Bag (1)", exact: true });
  await expect(bag).toBeVisible();
  await other.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "ltm.cart") throw new Error("Opening the drawer must not write the cart");
      setItem.call(this, key, value);
    };
  });
  await bag.click();
  const drawer = other.getByRole("dialog", { name: "Bag" });
  await expect(drawer.getByText(/Relaxed blazer/)).toBeVisible();
  await other.keyboard.press("Escape");
  await expect(drawer).not.toBeVisible();
  await other.reload();
  await other.getByRole("radio", { name: "L", exact: true }).press("Space");
  await other.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("button", { name: "Bag (2)", exact: true })).toBeVisible();
});

for (const viewport of [{ width: 1440, height: 650 }, { width: 390, height: 844 }, { width: 320, height: 844 }]) {
  test(`confirmation lands at the top at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/vi/shop/brick-blazer");
    await page.getByRole("radio", { name: "M", exact: true }).press("Space");
    await page.getByRole("button", { name: "Thêm vào giỏ" }).click();
    await page.getByRole("dialog", { name: "Giỏ hàng" }).getByRole("link", { name: "Thanh toán" }).click();
    for (const [label, value] of [
      ["Họ và tên", "Khách Mẫu"], ["Địa chỉ email", "example@example.com"], ["Số điện thoại", "0900000000"],
      ["Số nhà, tên đường", "01 Đường Mẫu"], ["Phường / xã", "Phường Mẫu"], ["Tỉnh / thành phố", "Hà Nội"],
    ]) {
      await page.getByLabel(label).fill(value);
    }
    const submit = page.getByRole("button", { name: "Đặt hàng giả lập" });
    await submit.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    const [landing] = await Promise.all([scrollAtHeadingMount(page, "Đã xác nhận đơn hàng."), submit.click()]);
    expect(landing).toBe(0);
  });
}
