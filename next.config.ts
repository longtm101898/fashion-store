import type { NextConfig } from "next";
import { defaultLocale } from "./src/lib/store";

const nextConfig: NextConfig = {
  env: {
    SITE_URL: new URL(process.env.SITE_URL ?? "http://127.0.0.1:3029").origin,
  },
  async redirects() {
    return [{ source: "/", destination: `/${defaultLocale}`, permanent: false }];
  },
};

export default nextConfig;
