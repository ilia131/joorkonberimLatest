import type { Metadata } from "next";
import localFont from "next/font/local";
import { Header, Footer } from "@/components/shell";
import { siteUrl } from "@/lib/seo";
import "./globals.css";
const vazir = localFont({
  src: [
    { path: "../public/fonts/Vazir-Light.woff2", weight: "300", style: "normal" },
    { path: "../public/fonts/Vazir.woff2", weight: "400", style: "normal" },
    { path: "../public/fonts/Vazir-Medium.woff2", weight: "500", style: "normal" },
    { path: "../public/fonts/Vazir-Bold.woff2", weight: "600 900", style: "normal" },
  ],
  display: "swap",
  variable: "--font-vazir",
});
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "جور کن بریم | ایران، نزدیک‌تر از همیشه",
    template: "%s | جور کن بریم",
  },
  description:
    "تورهای داخلی ایران، سفرهای خانوادگی و گروهی، نوروز ۱۴۰۶، طبیعت‌گردی، سفر اقساطی و مشاورهٔ سفر؛ با جور کن بریم.",
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fa" dir="rtl" className={vazir.variable}>
      <body id="top">
        <a href="#main" className="skip-link">
          رفتن به محتوای اصلی
        </a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
