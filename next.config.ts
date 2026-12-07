import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";
import { defaultLocale } from "./src/lib/store";

function buildSiteOrigin() {
  const origin = URL.parse(process.env.SITE_URL ?? "");
  return origin && (origin.protocol === "http:" || origin.protocol === "https:")
    ? origin.origin
    : "http://127.0.0.1:3029";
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
