import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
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

test("PDP deep-links to fitting room; a consented sample can be compared and added to the bag", async ({ page, baseURL }) => {
  const poseRequests: string[] = [];
  const offsite: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/fitting-room/pose/")) poseRequests.push(url.pathname);
    if (url.protocol.startsWith("http") && url.origin !== new URL(baseURL!).origin) offsite.push(url.href);
  });
  await page.goto("/en/shop/brick-blazer");
  const tryOn = page.getByRole("link", { name: "Try on online" });
  await expect(tryOn).toHaveAccessibleDescription(/pre-generated AI image.*on-device illustrations/);
  await page.getByRole("radio", { name: "Ink" }).check();
  await tryOn.click();
  await expect(page).toHaveURL(/\/en\/fitting-room\?product=brick-blazer&color=ink$/);
  await expect(page.getByRole("button", { name: "Relaxed blazer", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("combobox", { name: "Color" })).toHaveValue("1");
  const chooseSample = page.getByRole("button", { name: "Use sample model" });
  await expect(chooseSample).toBeDisabled();
  await expect(page.getByLabel("Upload photo", { exact: true })).toBeDisabled();
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await chooseSample.click();
  expect(poseRequests).toEqual([]);

  const artwork = page.waitForRequest((request) => request.url().endsWith("/garments/brick-blazer-alt.svg") && request.resourceType() === "fetch");
  await page.getByRole("button", { name: "Preview outfit" }).click();
  await artwork;
  const slider = page.getByRole("slider", { name: "Reveal outfit preview" });
  await expect(slider).toBeVisible({ timeout: 10000 });
  await expect(page.locator(".fitting-result-status")).toBeFocused();
  await expect(page.getByText(/Other previews use on-device illustrations/)).toBeVisible();
  await expect(page.locator(".fitting-frame-status")).toContainText("Pose fitted.");
  expect(poseRequests).toContain("/fitting-room/pose/runtime/vision_wasm_internal.wasm");
  expect(poseRequests).toContain("/fitting-room/pose/pose_landmarker_lite.task");
  expect(offsite).toEqual([]);
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("51");
  await expect(slider).toHaveAttribute("aria-valuetext", "After · Overlay: 49%");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download preview" }).click();
  expect((await download).suggestedFilename()).toBe("ltm-outfit-preview.png");
  await page.getByRole("combobox", { name: "Select a size : Relaxed blazer" }).selectOption("M");
  await page.getByRole("button", { name: "Add to bag : Relaxed blazer" }).click();
  const bag = page.getByRole("dialog", { name: "Bag" });
  await expect(bag.getByText("Relaxed blazer")).toBeVisible();
  await expect(bag.getByText(/Ink/)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Remove sample" }).click();
  await expect(slider).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Preview outfit" })).toBeDisabled();
});

test("the comparison waits for the AI sample, supports drag and keyboard, and downloads the displayed image", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release: () => void = () => {};
  const hold = new Promise<void>((resolve) => { release = resolve; });
  const localRenderRequests: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/fitting-room/pose/") ||
      (pathname.startsWith("/garments/") && request.resourceType() === "fetch")) localRenderRequests.push(pathname);
  });
  await page.route("**/fitting-room/ai/brick-blazer.webp", async (route) => {
    await hold;
    await route.continue();
  });

  await page.goto("/en/fitting-room?product=brick-blazer");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Use sample model" }).click();
  await page.getByRole("button", { name: "Preview outfit" }).click();
  const slider = page.getByRole("slider", { name: "Reveal outfit preview" });
  const after = page.locator(".fitting-after");
  const status = page.locator(".fitting-comparison").getByRole("status");
  try {
    await expect(page.getByText("Loading the comparison images…")).toBeVisible();
    await expect(status).toHaveAttribute("aria-live", "polite");
    await expect(after).toBeHidden();
    await expect(slider).toHaveCount(0);
    await page.locator(".fitting-result-status").focus();
    await page.keyboard.press("Tab");
    await expect(status).toBeFocused();
  } finally {
    release();
  }

  await expect(slider).toBeVisible();
  await expect(status).toContainText("Comparison ready.");
  await expect(status).toContainText("AI-generated sample image of the model");
  await expect(after).toHaveAccessibleName("After · AI sample");
  await expect(page.getByRole("button", { name: "Adjust placement" })).toHaveCount(0);
  expect(localRenderRequests).toEqual([]);
  await expect(status).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(slider).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Download preview" })).toBeFocused();
  const png = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download preview" }).click();
  const downloaded = await readFile(await (await png).path());
  const frameData = await after.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL().split(",")[1]);
  expect(downloaded).toEqual(Buffer.from(frameData, "base64"));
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

test("the comparison explains when artwork fails to load and allows a retry", async ({ page }) => {
  await page.route("**/fitting-room/ai/brick-blazer.webp", (route) => route.abort());
  await page.route("**/garments/brick-blazer.svg", (route) => route.request().resourceType() === "fetch" ? route.abort() : route.continue());
  await page.goto("/en/fitting-room?product=brick-blazer");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Use sample model" }).click();
  await page.getByRole("button", { name: "Preview outfit" }).click();
  const status = page.locator(".fitting-comparison").getByRole("status");
  await expect(status).toHaveText(/Couldn’t prepare the preview/);
  await expect(status).toHaveAttribute("aria-live", "polite");
  await expect(status).toHaveAttribute("tabindex", "0");
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Download preview" })).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Select a size : Relaxed blazer" })).toBeEnabled();
  await page.unroute("**/garments/brick-blazer.svg");
  await page.getByRole("button", { name: "Retry preview" }).click();
  await expect(page.getByRole("slider", { name: "Reveal outfit preview" })).toBeVisible();
});

test("blocked AI and pose assets still produce a downloadable and adjustable preview", async ({ page }) => {
  await page.route("**/fitting-room/ai/brick-blazer.webp", (route) => route.abort());
  await page.route("**/pose_landmarker_lite.task", (route) => route.abort());
  await page.goto("/en/fitting-room?product=brick-blazer");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Use sample model" }).click();
  await page.getByRole("button", { name: "Preview outfit" }).click();
  await expect(page.getByRole("slider", { name: "Reveal outfit preview" })).toBeVisible();
  await expect(page.locator(".fitting-frame-status")).toContainText("No reliable pose was available.");
  await expect(page.locator(".fitting-after")).toHaveAccessibleName("After · Overlay");
  await page.getByRole("button", { name: "Adjust placement" }).click();
  const scale = page.getByRole("slider", { name: "Scale" });
  await scale.press("ArrowRight");
  await expect(scale).toHaveValue("101");
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download preview" }).click();
  expect((await file).suggestedFilename()).toBe("ltm-outfit-preview.png");
});

test.describe("mobile comparison gestures", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("allows pinch zoom without breaking horizontal touch drag", async ({ page }) => {
    await page.goto("/en/fitting-room?product=brick-blazer");
    await page.getByRole("checkbox", { name: /I agree/ }).check();
    await page.getByRole("button", { name: "Use sample model" }).click();
    await page.getByRole("button", { name: "Preview outfit" }).click();

    const slider = page.getByRole("slider", { name: "Reveal outfit preview" });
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

test("a personal upload is composited locally and is cleared when consent is withdrawn", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (["POST", "PUT", "PATCH"].includes(request.method()) || request.url().includes("/api/try-on")) requests.push(request.url());
  });
  await page.goto("/en/fitting-room?product=brick-blazer");
  const consent = page.getByRole("checkbox", { name: /I agree/ });
  await consent.check();
  const upload = page.getByLabel("Upload photo", { exact: true });
  await upload.setInputFiles({ name: "oversized.png", mimeType: "image/png", buffer: Buffer.alloc(8 * 1024 * 1024 + 1) });
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toHaveText("Choose an image no larger than 8 MB.");
  await upload.setInputFiles({ name: "fake.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a photo") });
  await expect(alert).toHaveText("Choose a valid JPG, PNG or WebP image.");
  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL().split(",")[1];
  });
  await upload.setInputFiles({ name: "green.png", mimeType: "image/png", buffer: Buffer.from(image, "base64") });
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

  await page.getByRole("button", { name: "Preview outfit" }).click();
  const slider = page.getByRole("slider", { name: "Reveal outfit preview" });
  await expect(slider).toBeVisible();
  await expect(page.locator(".fitting-frame-status")).toContainText("No reliable pose was available.");
  const pixels = await page.locator(".fitting-frames canvas").evaluateAll((layers) => layers.map((node) => {
    const ctx = (node as HTMLCanvasElement).getContext("2d")!;
    return [[10, 10], [375, 510]].map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
  }));
  expect(pixels[0]).toEqual([[0, 255, 0, 255], [0, 255, 0, 255]]);
  expect(pixels[1][0]).toEqual(pixels[0][0]);
  expect(pixels[1][1][0]).toBeGreaterThan(pixels[1][1][1]);
  expect(requests).toEqual([]);
  await consent.uncheck();
  await expect(slider).toHaveCount(0);
  await expect(page.locator(".fitting-photo-token")).toHaveCount(0);
  await expect(upload).toBeDisabled();
});

test("translucent photos match the downloaded preview on both sides of the comparison", async ({ page }) => {
  await page.goto("/en/fitting-room?product=brick-blazer");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d")!;
    context.fillStyle = "rgba(0, 0, 255, .5)";
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL().split(",")[1];
  });
  await page.getByLabel("Upload photo", { exact: true }).setInputFiles({
    name: "translucent.png", mimeType: "image/png", buffer: Buffer.from(image, "base64"),
  });
  await page.getByRole("button", { name: "Preview outfit" }).click();
  await expect(page.getByRole("slider", { name: "Reveal outfit preview" })).toHaveValue("50");
  const comparison = page.locator(".fitting-split");
  const screenshot = await comparison.screenshot();
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download preview" }).click();
  const download = await readFile(await (await file).path());
  const pixels = await comparison.evaluate(async (element, [screen, png]) => {
    async function sample(base64: string, background?: string) {
      const img = new Image();
      img.src = `data:image/png;base64,${base64}`;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const context = canvas.getContext("2d")!;
      if (background) {
        context.fillStyle = background;
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(img, 0, 0);
      return [.2, .8].map((column) =>
        Array.from(context.getImageData(Math.floor(canvas.width * column), Math.floor(canvas.height * .2), 1, 1).data));
    }
    return { comparison: await sample(screen), expected: await sample(png, getComputedStyle(element).backgroundColor), raw: await sample(png) };
  }, [screenshot.toString("base64"), download.toString("base64")]);
  expect(pixels.raw.map((pixel) => pixel[3])).toEqual([128, 128]);
  expect(pixels.comparison).toEqual(pixels.expected);
});

test("replacement validation and a running try-on cannot overlap", async ({ page }) => {
  let release: () => void = () => {};
  const hold = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/garments/brick-blazer.svg", async (route) => {
    if (route.request().resourceType() === "fetch") await hold;
    await route.continue();
  });
  await page.goto("/en/fitting-room?product=brick-blazer");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  const sample = page.getByRole("button", { name: "Use sample model" });
  await sample.click();
  const start = page.getByRole("button", { name: "Preview outfit" });
  await expect(start).toBeEnabled();
  await page.evaluate(() => {
    const decode = window.createImageBitmap;
    window.createImageBitmap = (source) => new Promise((resolve) => {
      window.addEventListener("continue-photo-validation", () => {
        window.createImageBitmap = decode;
        resolve(decode(source));
      }, { once: true });
    });
  });
  const upload = page.getByLabel("Upload photo", { exact: true });
  await upload.setInputFiles("public/fitting-room/model-before.webp");
  await expect(page.getByText("Checking your photo…")).toBeVisible();
  await expect(start).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event("continue-photo-validation")));
  await expect(page.locator(".fitting-photo-token img")).toHaveAttribute("src", /^blob:/);

  await start.click();
  try {
    await expect(sample).toBeDisabled();
    await expect(upload).toBeDisabled();
    await expect(page.getByRole("button", { name: "Open camera" })).toBeDisabled();
  } finally {
    release();
  }
  await expect(page.getByRole("slider", { name: "Reveal outfit preview" })).toBeVisible({ timeout: 10000 });
  await expect(upload).toBeEnabled();
});

test("preparing a preview locks garment edits without locking personal photo deletion", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  let release: () => void = () => {};
  const hold = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/garments/brick-blazer.svg", async (route) => {
    if (route.request().resourceType() === "fetch") await hold;
    await route.continue().catch(() => {});
  });
  await page.goto("/en/fitting-room?product=brick-blazer");
  const consent = page.getByRole("checkbox", { name: /I agree/ });
  await expect(page.getByRole("button", { name: "Use sample model" })).toBeInViewport({ ratio: 1 });
  await consent.check();
  await page.getByLabel("Upload photo", { exact: true }).setInputFiles("public/fitting-room/model-before.webp");
  const start = page.getByRole("button", { name: "Preview outfit" });
  await expect(start).toBeEnabled();
  await start.evaluate((button) => button.scrollIntoView({ block: "end", behavior: "instant" }));
  await start.click();
  const card = page.getByRole("button", { name: "Relaxed blazer", exact: true });
  await expect(card).toBeDisabled();
  await expect(page.getByRole("button", { name: "Bottoms", exact: true })).toBeDisabled();
  await expect(page.getByText("Preparing your preview…")).toBeInViewport({ ratio: 1 });
  await expect(consent).toBeEnabled();
  const remove = page.getByRole("button", { name: "Delete my photo" });
  await expect(remove).toBeEnabled();
  await remove.click();
  release();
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

test("placement controls move and scale the canvas, and reset restores the overlay", async ({ page }) => {
  await page.goto("/en/fitting-room?product=brick-blazer");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Use sample model" }).click();
  await page.getByRole("button", { name: "Bottoms", exact: true }).click();
  await page.getByRole("button", { name: "Pleated trousers", exact: true }).click();
  await page.getByRole("button", { name: "Preview outfit" }).click();
  await page.getByRole("button", { name: "Adjust placement" }).click();
  const canvas = page.locator(".fitting-after");
  const snapshot = () => canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL());
  const original = await snapshot();
  const garment = page.getByRole("combobox", { name: "Garment to adjust" });
  await expect(garment).toHaveValue("tops");
  await garment.selectOption("bottoms");
  const scale = page.getByRole("slider", { name: "Scale" });
  await scale.press("ArrowRight");
  await expect(scale).toHaveValue("101");
  expect(await snapshot()).not.toBe(original);
  const target = page.locator(".fitting-placement-drag");
  await target.scrollIntoViewIfNeeded();
  const bounds = (await target.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 30, bounds.y + bounds.height / 2 + 20);
  await page.mouse.up();
  await expect(page.getByRole("slider", { name: "Horizontal" })).not.toHaveValue("52");
  await expect(page.getByRole("slider", { name: "Vertical" })).not.toHaveValue("85");
  await page.getByRole("button", { name: "Reset placement" }).click();
  expect(await snapshot()).toBe(original);
});

test("the fitting room drawer opens the bag at the top on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/fitting-room?product=brick-blazer");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Use sample model" }).click();
  await page.getByRole("button", { name: "Preview outfit" }).click();
  await page.getByRole("combobox", { name: "Select a size : Relaxed blazer" }).selectOption("M", { timeout: 10000 });
  await page.getByRole("button", { name: "Add to bag : Relaxed blazer" }).click();
  const viewBag = page.getByRole("dialog", { name: "Bag" }).getByRole("link", { name: "View bag" });
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const [landing] = await Promise.all([scrollAtHeadingMount(page, "Your bag."), viewBag.click()]);
  expect(landing).toBe(0);
});
