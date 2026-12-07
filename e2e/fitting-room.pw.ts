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
  const tryOn = page.getByRole("link", { name: "Try on online" });
  await expect(tryOn).toHaveAccessibleDescription(/pre-rendered sample/);
  await tryOn.click();
  await expect(page).toHaveURL(/\/en\/fitting-room\?product=brick-blazer$/);
  await expect(page.getByRole("button", { name: "Relaxed blazer", exact: true })).toHaveAttribute("aria-pressed", "true");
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
  await expect(page.locator(".fitting-result-status")).toBeFocused();
  await expect(page.getByText("This pre-rendered sample does not show your photo or the garments you selected.")).toBeVisible();
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("51");
  await expect(slider).toHaveAttribute("aria-valuetext", "After · Sample: 49%");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download sample result" }).click();
  expect((await download).suggestedFilename()).toBe("ltm-sample-result.webp");
  await page.getByRole("combobox", { name: "Select a size : Relaxed blazer" }).selectOption("M");
  await page.getByRole("button", { name: "Add to bag : Relaxed blazer" }).click();
  const bag = page.getByRole("dialog", { name: "Bag" });
  await expect(bag.getByText("Relaxed blazer")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Remove sample" }).click();
  await expect(slider).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start mock try-on" })).toBeDisabled();
});

test("the comparison waits for both images and can be dragged or adjusted with the keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release: () => void = () => {};
  const hold = new Promise<void>((resolve) => { release = resolve; });
  await page.route((url) => url.searchParams.get("url") === "/fitting-room/model-after.webp", async (route) => {
    await hold;
    await route.continue();
  });

  await page.goto("/en/fitting-room?product=brick-blazer");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Use sample model" }).click();
  await page.getByRole("button", { name: "Start mock try-on" }).click();
  const slider = page.getByRole("slider", { name: "Reveal sample result" });
  const after = page.locator(".fitting-after");
  const status = page.locator(".fitting-comparison").getByRole("status");
  try {
    await expect(page.getByText("Loading both sample images…")).toBeVisible();
    await expect(status).toHaveAttribute("aria-live", "polite");
    await expect(after).toBeHidden();
    await expect(slider).toHaveCount(0);
    await expect(page.locator(".fitting-result-status")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(status).toBeFocused();
  } finally {
    release();
  }

  await expect(slider).toBeVisible();
  await expect(status).toHaveText("Comparison ready.");
  await expect(status).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(slider).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Download sample result" })).toBeFocused();
  await expect(after).toHaveCSS("clip-path", "inset(0px 0px 0px 50%)");
  await slider.focus();
  await page.keyboard.press("Home");
  await expect(after).toHaveCSS("clip-path", "inset(0px 0px 0px 0%)");
  await page.keyboard.press("End");
  await expect(after).toHaveCSS("clip-path", "inset(0px 0px 0px 100%)");

  const handle = page.locator(".fitting-handle");
  await handle.scrollIntoViewIfNeeded();
  const [knob, frame] = await Promise.all([handle.boundingBox(), page.locator(".fitting-split").boundingBox()]);
  if (!knob || !frame) throw new Error("Comparison handle and frame must be visible");
  const y = knob.y + knob.height / 2;
  await page.mouse.move(knob.x + knob.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(frame.x + frame.width / 4, y, { steps: 5 });
  await page.mouse.up();
  await expect(slider).toHaveValue(/^(24|25|26)$/);
});

test("the comparison explains when a sample image fails to load", async ({ page }) => {
  await page.route((url) => url.searchParams.get("url") === "/fitting-room/model-after.webp", (route) => route.abort());
  await page.goto("/en/fitting-room?product=brick-blazer");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Use sample model" }).click();
  await page.getByRole("button", { name: "Start mock try-on" }).click();
  await expect(page.getByText(/Couldn’t load both sample images/)).toBeVisible();
  const status = page.locator(".fitting-comparison").getByRole("status");
  await expect(status).toHaveText(/Couldn’t load both sample images/);
  await expect(status).toHaveAttribute("aria-live", "polite");
  await expect(status).toHaveAttribute("tabindex", "0");
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Download sample result" })).toBeVisible();
});

test.describe("mobile comparison gestures", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("allows pinch zoom without breaking horizontal touch drag", async ({ page }) => {
    await page.goto("/en/fitting-room?product=brick-blazer");
    await page.getByRole("checkbox", { name: /I agree/ }).check();
    await page.getByRole("button", { name: "Use sample model" }).click();
    await page.getByRole("button", { name: "Start mock try-on" }).click();

    const slider = page.getByRole("slider", { name: "Reveal sample result" });
    await expect(slider).toHaveCSS("touch-action", "pan-y pinch-zoom");
    const handle = page.locator(".fitting-handle");
    await handle.scrollIntoViewIfNeeded();
    const knob = await handle.boundingBox();
    if (!knob) throw new Error("Comparison handle must be visible");
    const x = Math.round(knob.x + knob.width / 2);
    const y = Math.round(knob.y + knob.height / 2);
    const touch = await page.context().newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let offset = 15; offset <= 75; offset += 15) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - offset, y }] });
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(slider).toHaveValue(/^(2[0-9]|3[0-9])$/);
  });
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
  await expect(page.locator(".fitting-comparison img[src^='blob:']")).toHaveCount(0);
  await expect(upload).toBeEnabled();
});

test("a running job locks garment edits without locking personal photo deletion", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.route("**/api/try-on/*", (route) => route.fulfill({ json: { status: "pending" } }));
  await page.goto("/en/fitting-room?product=brick-blazer");
  const consent = page.getByRole("checkbox", { name: /I agree/ });
  await expect(page.getByRole("button", { name: "Use sample model" })).toBeInViewport({ ratio: 1 });
  await consent.check();
  await page.getByLabel("Upload photo", { exact: true }).setInputFiles("public/fitting-room/model-before.webp");
  const start = page.getByRole("button", { name: "Start mock try-on" });
  await expect(start).toBeEnabled();
  await start.evaluate((button) => button.scrollIntoView({ block: "end", behavior: "instant" }));
  const accepted = page.waitForResponse((response) => response.url().endsWith("/api/try-on") && response.status() === 202);
  await start.click();
  await accepted;
  const card = page.getByRole("button", { name: "Relaxed blazer", exact: true });
  await expect(card).toBeDisabled();
  await expect(page.getByRole("button", { name: "Bottoms", exact: true })).toBeDisabled();
  await expect(page.getByText("Preparing your sample result…")).toBeInViewport({ ratio: 1 });
  await expect(consent).toBeEnabled();
  const remove = page.getByRole("button", { name: "Delete my photo" });
  await expect(remove).toBeEnabled();
  await remove.click();
  await expect(consent).toBeFocused();
  await expect(card).toBeEnabled();
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await expect(start).toBeDisabled();
  await expect(page.locator(".fitting-photo-token")).toHaveCount(0);
});

test("thumbnail cards show the selected outfit and preserve category rules", async ({ page }) => {
  await page.goto("/en/fitting-room?product=brick-blazer");
  const selected = page.locator(".fitting-outfit-summary");
  const chooseFirst = async (category: string) => {
    await page.getByRole("button", { name: category, exact: true }).click();
    const card = page.getByRole("list", { name: category, exact: true }).getByRole("button").first();
    const name = await card.innerText();
    await card.click();
    await expect(card).toHaveAttribute("aria-pressed", "true");
    await expect(selected).toContainText(name);
    return name;
  };
  const bottoms = await chooseFirst("Bottoms");
  await expect(selected).toContainText("Relaxed blazer");
  await chooseFirst("Dresses");
  await expect(selected).not.toContainText("Relaxed blazer");
  await expect(selected).not.toContainText(bottoms);
});

test("transient failures offer a retry and quota exhaustion offers size help instead", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/try-on", (route) => route.fulfill({ status: ++attempts === 1 ? 500 : 429 }));
  await page.goto("/en/fitting-room?product=brick-blazer");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Use sample model" }).click();
  await page.getByRole("button", { name: "Start mock try-on" }).click();
  await page.getByRole("button", { name: "Retry mock try-on" }).click();
  await expect(page.locator(".fitting-result-status")).toContainText("daily try-on limit");
  await expect(page.getByRole("button", { name: "Retry mock try-on" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start mock try-on" })).toBeDisabled();
  await expect(page.getByRole("combobox", { name: "Select a size : Relaxed blazer" })).toBeEnabled();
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
