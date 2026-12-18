import type { MetadataRoute } from "next";
import { allowIndexing, siteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      disallow: ["/admin", "/django-admin", "/api/", "/account"],
    },
    ...(allowIndexing ? { sitemap: `${siteUrl}/sitemap.xml` } : {}),
  };
}
