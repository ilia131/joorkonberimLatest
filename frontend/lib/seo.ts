export const siteUrl = "https://joorkonberim.ir";

export const allowIndexing = process.env.NEXT_PUBLIC_SITE_INDEXING === "1";

export function publicPageMetadata(path: string) {
  return allowIndexing
    ? { robots: { index: true, follow: true }, alternates: { canonical: path } }
    : { robots: { index: false, follow: false } };
}
