export async function catalogItem<T>(path: string): Promise<T | undefined> {
  const backend = process.env.API_INTERNAL_URL || (process.env.NODE_ENV === "production" ? "" : "http://127.0.0.1:8000");
  if (!backend) throw new Error("Set API_INTERNAL_URL for Next.js.");
  const response = await fetch(`${backend}/api${path}`, {
    cache: "no-store",
    headers: process.env.CATALOG_PROXY_HTTPS === "1" ? {"X-Forwarded-Proto": "https"} : {},
  });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error("دریافت اطلاعات سفر ناموفق بود.");
  return response.json() as Promise<T>;
}
