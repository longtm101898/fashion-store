import { PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } from "next/constants";
import { afterEach, describe, expect, it, vi } from "vitest";
import config from "./next.config";

afterEach(() => vi.unstubAllEnvs());

describe("storefront build origin", () => {
  it("uses Netlify's public URL when SITE_URL is blank", () => {
    vi.stubEnv("SITE_URL", " ");
    vi.stubEnv("URL", "https://ltm-fashion-store.netlify.app");
    expect(config(PHASE_PRODUCTION_BUILD).env?.SITE_URL).toBe("https://ltm-fashion-store.netlify.app");
  });

  it("honors the explicit SITE_URL before Netlify's URL", () => {
    vi.stubEnv("SITE_URL", "ltm.example.com");
    vi.stubEnv("URL", "https://ltm-fashion-store.netlify.app");
    expect(config(PHASE_PRODUCTION_BUILD).env?.SITE_URL).toBe("https://ltm.example.com");
    expect(config(PHASE_PRODUCTION_SERVER).env).toBeUndefined();
  });
});
