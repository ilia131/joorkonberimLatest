import type { MetadataRoute } from "next";
import { articles } from "@/lib/data";
import { allowIndexing, siteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!allowIndexing) return [];

  const paths = ["/", "/journal", ...articles.map((article) => `/journal/${article.id}`)];
  return paths.map((path) => ({ url: new URL(path, siteUrl).href }));
}
