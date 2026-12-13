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
import { publicPageMetadata } from "@/lib/seo";

export const metadata = {
  title: "تورهای داخلی و طبیعت‌گردی ایران",
  ...publicPageMetadata("/"),
  description: "برای سفر بعدی‌تان در ایران، مقصدها و برنامه‌های پیشنهادی جور کن بریم را ببینید. تاریخ، تعداد همسفران و بودجه‌تان را بگویید تا برای انتخاب تور مشاوره بگیرید.",
};

export default function Home() {
  return (
    <>
      <Hero />
      <TravelDiscovery />
      <FeaturedTours />
      <DestinationGallery />
      <TravelWays />
      <TrustSection />
      <GroupBanner />
      <JournalPreview />
      <FAQ />
      <ConsultationBanner />
    </>
  );
}
