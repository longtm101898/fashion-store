import type { Page } from "@playwright/test";

export function scrollAtHeadingMount(page: Page, heading: string) {
  return page.evaluate((title) => new Promise<number>((resolve) => {
    const observer = new MutationObserver(() => {
      if (![...document.querySelectorAll("main h1")].some((element) => element.textContent === title)) return;
      observer.disconnect();
      resolve(window.scrollY);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }), heading);
}
