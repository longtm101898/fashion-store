import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";
import { defaultLocale } from "./src/lib/store";

function buildSiteOrigin() {
  const value = process.env.SITE_URL?.trim() || process.env.URL?.trim();
  if (!value) return "http://127.0.0.1:3029";
  const origin = URL.parse(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`);
  if (origin && (origin.protocol === "http:" || origin.protocol === "https:")) return origin.origin;
  console.warn("Invalid SITE_URL; omitting metadata that requires a public origin.");
  return "";
}

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/", destination: `/${defaultLocale}`, permanent: false }];
  },
};

export default function config(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD || phase === PHASE_DEVELOPMENT_SERVER) {
    return { ...nextConfig, env: { SITE_URL: buildSiteOrigin() } };
  }
  return nextConfig;
}
