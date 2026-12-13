import { Suspense } from "react";
import {Schema} from "@/components/schema";
import {siteUrl} from "@/lib/seo";
import { Hero } from "@/components/hero";
import { TravelDiscovery } from "@/components/travel-discovery";
import { FeaturedTours } from "@/components/tour-ui";
import {
  DestinationGallery,
  TravelWays,
  TrustSection,
  GroupBanner,
  JournalPreview,
  ConsultationBanner,
  FAQ,
} from "@/components/home-sections";
import { publicPageMetadata, shareMetadata } from "@/lib/seo";

export const metadata = {
  verification: { google: "3asX7HsIM1IeeTuhYvhj7wYkqsVswc5zDUpLoiOT-O0" },
  title: "تورهای داخلی و طبیعت‌گردی ایران",
  ...publicPageMetadata("/"),
  ...shareMetadata("/", "تورهای داخلی و طبیعت‌گردی ایران", "برای سفر بعدی‌تان در ایران، مقصدها و برنامه‌های پیشنهادی جور کن بریم را ببینید. تاریخ، تعداد همسفران و بودجه‌تان را بگویید تا برای انتخاب تور مشاوره بگیرید."),
  description: "برای سفر بعدی‌تان در ایران، مقصدها و برنامه‌های پیشنهادی جور کن بریم را ببینید. تاریخ، تعداد همسفران و بودجه‌تان را بگویید تا برای انتخاب تور مشاوره بگیرید.",
};

export default function Home() {
  return (
    <>
      <Schema data={{"@type":"WebSite", name:"جور کن بریم", url:siteUrl, inLanguage:"fa-IR"}} />
      <Hero />
      <TravelDiscovery />
      <FeaturedTours />
      <Suspense fallback={<div style={{minHeight:420}} aria-hidden="true" />}><DestinationGallery /></Suspense>
      <TravelWays />
      <TrustSection />
      <GroupBanner />
      <JournalPreview />
      <Suspense fallback={<div style={{minHeight:360}} aria-hidden="true" />}><FAQ /></Suspense>
      <ConsultationBanner />
    </>
  );
}
