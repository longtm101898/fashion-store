import { expect, test } from "@playwright/test";
import { request as httpRequest } from "node:http";
import { scrollAtHeadingMount } from "./scroll-landing";

test("the try-on API rejects oversized JSON with or without a declared length", async ({ request, baseURL }) => {
  const response = await request.post("/api/try-on", { data: { extra: "x".repeat(512) } });
  expect(response.status()).toBe(413);

  const status = await new Promise<number | undefined>((resolve, reject) => {
    const upload = httpRequest(new URL("/api/try-on", baseURL), {
      method: "POST",
      headers: { "Content-Type": "application/json", "Transfer-Encoding": "chunked" },
    }, (incoming) => {
      incoming.resume();
      resolve(incoming.statusCode);
    });
    upload.on("error", reject);
    upload.write(" ".repeat(400));
    upload.end(" ".repeat(200));
  });
  expect(status).toBe(413);
});

test("PDP deep-links to fitting room; a consented sample can be compared and added to the bag", async ({ page }) => {
  await page.goto("/en/shop/brick-blazer");
  await page.getByRole("link", { name: "Try on online" }).click();
  await expect(page).toHaveURL(/\/en\/fitting-room\?product=brick-blazer$/);
  await expect(page.getByRole("combobox", { name: "Tops", exact: true })).toHaveValue("brick-blazer");
  const chooseSample = page.getByRole("button", { name: "Use sample model" });
  await expect(chooseSample).toBeDisabled();
  await expect(page.getByLabel("Upload photo", { exact: true })).toBeDisabled();
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await chooseSample.click();

  const posted = page.waitForRequest((request) => request.url().endsWith("/api/try-on") && request.method() === "POST");
  await page.getByRole("button", { name: "Start mock try-on" }).click();
  expect((await posted).postDataJSON()).toEqual({ photo: { sampleId: "studio-01" }, garmentIds: ["brick-blazer"] });
  await expect(page.getByText("Preparing your sample result…")).toBeVisible();
  const slider = page.getByRole("slider", { name: "Reveal sample result" });
  await expect(slider).toBeVisible({ timeout: 10000 });
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("51");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download sample result" }).click();
  expect((await download).suggestedFilename()).toBe("ltm-sample-result.webp");
  await page.getByRole("combobox", { name: "Select a size : Relaxed blazer" }).selectOption("M");
  await page.getByRole("button", { name: "Add to bag : Relaxed blazer" }).click();
  const bag = page.getByRole("dialog", { name: "Bag" });
  await expect(bag.getByText("Relaxed blazer")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Delete my photo" }).click();
  await expect(slider).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start mock try-on" })).toBeDisabled();
});

test("a personal upload only sends its hash and is cleared when consent is withdrawn", async ({ page }) => {
  await page.goto("/en/fitting-room?product=brick-blazer");
  const consent = page.getByRole("checkbox", { name: /I agree/ });
  await consent.check();
  const upload = page.getByLabel("Upload photo", { exact: true });
  await upload.setInputFiles({ name: "oversized.png", mimeType: "image/png", buffer: Buffer.alloc(8 * 1024 * 1024 + 1) });
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toHaveText("Choose an image no larger than 8 MB.");
  await upload.setInputFiles({ name: "fake.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a photo") });
  await expect(alert).toHaveText("Choose a valid JPG, PNG or WebP image.");
  await upload.setInputFiles("public/fitting-room/model-before.webp");
  const photo = page.locator(".fitting-photo-token img");
  await expect(photo).toHaveAttribute("src", /^blob:/);
  const original = (await photo.getAttribute("src"))!;
  await upload.setInputFiles({ name: "invalid.png", mimeType: "image/png", buffer: Buffer.from("not a photo") });
  await expect(alert).toHaveText("Choose a valid JPG, PNG or WebP image.");
  await expect(photo).toHaveAttribute("src", original);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.resolve(new MediaStream());
  });
  const camera = page.getByRole("button", { name: "Open camera" });
  await camera.click();
  await expect(camera).toHaveAttribute("aria-expanded", "true");
  await camera.click();
  await expect(camera).toHaveAttribute("aria-expanded", "false");
  await expect(photo).toHaveAttribute("src", original);

  const sent = page.waitForRequest((request) => request.url().endsWith("/api/try-on") && request.method() === "POST");
  await page.getByRole("button", { name: "Start mock try-on" }).click();
  expect((await sent).postDataJSON()).toEqual({ photo: { hash: expect.stringMatching(/^[a-f0-9]{64}$/) }, garmentIds: ["brick-blazer"] });
  await consent.uncheck();
  await expect(page.locator(".fitting-photo-token")).toHaveCount(0);
  await expect(upload).toBeDisabled();
});

test("replacement validation and a running try-on cannot overlap", async ({ page }) => {
  await page.goto("/en/fitting-room?product=brick-blazer");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  const sample = page.getByRole("button", { name: "Use sample model" });
  await sample.click();
  const start = page.getByRole("button", { name: "Start mock try-on" });
  await expect(start).toBeEnabled();
  await page.evaluate(() => {
    const decode = window.createImageBitmap;
    window.createImageBitmap = (source) => new Promise((resolve) => {
      window.addEventListener("continue-photo-validation", () => resolve(decode(source)), { once: true });
    });
  });
  const upload = page.getByLabel("Upload photo", { exact: true });
  await upload.setInputFiles("public/fitting-room/model-before.webp");
  await expect(page.getByText("Checking your photo…")).toBeVisible();
  await expect(start).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event("continue-photo-validation")));
  await expect(page.locator(".fitting-photo-token img")).toHaveAttribute("src", /^blob:/);

  const submitted = page.waitForRequest((request) => request.url().endsWith("/api/try-on") && request.method() === "POST");
  await start.click();
  expect((await submitted).postDataJSON().photo).toEqual({ hash: expect.stringMatching(/^[a-f0-9]{64}$/) });
  await expect(sample).toBeDisabled();
  await expect(upload).toBeDisabled();
  await expect(page.getByRole("button", { name: "Open camera" })).toBeDisabled();
  await expect(page.getByRole("slider", { name: "Reveal sample result" })).toBeVisible({ timeout: 10000 });
  await expect(upload).toBeEnabled();
});

test("the fitting room drawer opens the bag at the top on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/fitting-room?product=brick-blazer");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Use sample model" }).click();
  await page.getByRole("button", { name: "Start mock try-on" }).click();
  await page.getByRole("combobox", { name: "Select a size : Relaxed blazer" }).selectOption("M", { timeout: 10000 });
  await page.getByRole("button", { name: "Add to bag : Relaxed blazer" }).click();
  const viewBag = page.getByRole("dialog", { name: "Bag" }).getByRole("link", { name: "View bag" });
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const [landing] = await Promise.all([scrollAtHeadingMount(page, "Your bag."), viewBag.click()]);
  expect(landing).toBe(0);
});
