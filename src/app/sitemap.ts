import type { MetadataRoute } from "next";
import { storefrontSitemap } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return storefrontSitemap();
}
