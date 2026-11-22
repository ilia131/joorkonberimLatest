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
