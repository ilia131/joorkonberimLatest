export const siteUrl = "https://joorkonberim.ir";

export const allowIndexing = process.env.NEXT_PUBLIC_SITE_INDEXING === "1";

export function publicPageMetadata(path: string) {
  return allowIndexing
    ? { robots: { index: true, follow: true }, alternates: { canonical: path } }
    : { robots: { index: false, follow: false } };
}

export function shareMetadata(path: string, title: string, description: string, image = "/images/iran-train.webp", article = false) {
  const url = new URL(path, siteUrl).href;
  const images = [new URL(image || "/images/iran-train.webp", siteUrl).href];
  return {
    openGraph: {title, description, url, images, siteName:"جور کن بریم", locale:"fa_IR", type: article ? "article" as const : "website" as const},
    twitter: {card:"summary_large_image" as const, title, description, images},
  };
}
