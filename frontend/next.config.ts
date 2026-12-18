import type { NextConfig } from "next";
import path from "node:path";

const backend = process.env.API_INTERNAL_URL || (process.env.NODE_ENV === "production" ? "" : "http://127.0.0.1:8000");
if (!backend) throw new Error("Set API_INTERNAL_URL before building Next.js.");
const config: NextConfig = {
  poweredByHeader: false,
  skipTrailingSlashRedirect: true,
  allowedDevOrigins: ["127.0.0.1"],
  ...(process.env.DEPLOY_STANDALONE === "1" ? {
    output: "standalone" as const,
    outputFileTracingRoot: path.resolve(__dirname, ".."),
    distDir: ".next-deploy",
  } : {}),
  images: { qualities: [75, 85], unoptimized: process.env.DEPLOY_STANDALONE === "1" },
  turbopack: { root: path.resolve(__dirname, "..") },
  async headers() {
    // Keep backend and file responses under their own security policies.
    if (process.env.NODE_ENV !== "production") return [];
    return [{
      source: "/:path((?!api(?:/|$)|django-admin(?:/|$)|staff-receipt(?:/|$)|media(?:/|$)|static(?:/|$)|_next(?:/|$)).*)",
      headers: [
        { key: "Strict-Transport-Security", value: "max-age=86400" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    }];
  },
  async rewrites() {
    return [
      {source: "/api/v1/:path*", destination: `${backend}/api/v1/:path*/`},
      ...["docs", "redoc", "schema"].map((item) => ({
        source: `/api/${item}`, destination: `${backend}/api/${item}/`,
      })),
      ...["django-admin", "staff-receipt"].map((prefix) => ({
        source: `/${prefix}/:path*`, destination: `${backend}/${prefix}/:path*/`,
      })),
      ...["media", "static", "api"].map((prefix) => ({
        source: `/${prefix}/:path*`, destination: `${backend}/${prefix}/:path*`,
      })),
    ];
  },
};
export default config;
