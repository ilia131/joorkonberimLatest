import type { MetadataRoute } from "next";
import { catalogItem } from "@/lib/catalog-server";
import { articles, type Destination, type Tour } from "@/lib/data";
import { allowIndexing, siteUrl } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!allowIndexing) return [];

  const [tours, destinations] = await Promise.all([
    catalogItem<Tour[]>("/tours"),
    catalogItem<Destination[]>("/destinations"),
  ]);

  const paths = [
    "/", "/about", "/contact", "/destinations", "/group-request",
    "/journal", "/policies", "/services", "/tours",
    ...articles.map(({ id }) => `/journal/${encodeURIComponent(id)}`),
    ...(tours ?? []).map(({ id }) => `/tours/${encodeURIComponent(id)}`),
    ...(destinations ?? []).map(({ id }) => `/destinations/${encodeURIComponent(id)}`),
  ];
  return paths.map((path) => ({ url: new URL(path, siteUrl).href }));
}
