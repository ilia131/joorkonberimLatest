import Image from "next/image";
import { ArrowUpLeft, Heart, Star } from "lucide-react";
import Link from "next/link";
import config from "@/lib/travel-community.json";

type CommunityConfig = {
  demo: boolean;
  travelerCount: number | null;
  rating: number | null;
  reviewCount: number | null;
  portraits: string[];
};
const community: CommunityConfig = config;
const number = (n: number) => new Intl.NumberFormat("fa-IR").format(n);

/** Stock portraits stay explicitly marked until real, consented photos replace them. */
export function TravelerCommunity({
  variant = "inline",
}: {
  variant?: "inline" | "photo" | "side";
}) {
  const hasCount =
    !community.demo &&
    community.travelerCount !== null &&
    community.travelerCount > 0;
  const hasRating =
    !community.demo &&
    community.rating !== null &&
    community.reviewCount !== null &&
    community.reviewCount > 0;
  return (
    <Link href="/about" className={`traveler-community community-${variant}`}>
      <div className="traveler-portraits" aria-hidden="true">
        {community.portraits.slice(0, 4).map((src, i) => (
          <span
            className="traveler-portrait"
            style={{ "--portrait-order": i } as React.CSSProperties}
            key={src}
          >
            <Image src={src} alt="" width={60} height={60} sizes="60px" />
          </span>
        ))}
        <span className="community-heart">
          <Heart size={11} fill="currentColor" />
        </span>
      </div>
      <div className="community-copy">
        <span className="community-kicker">
          {hasCount ? "همراهِ بیش از" : "هم‌مسیرِ لحظه‌های خوب"}
        </span>
        <strong>
          {hasCount
            ? `${number(community.travelerCount!)} همسفر`
            : "سفر، با هم قشنگ‌تره."}
        </strong>
        {hasRating ? (
          <span className="community-rating">
            <Star size={12} fill="currentColor" />
            {number(community.rating!)} از ۵{" "}
            <span>از {number(community.reviewCount!)} تجربهٔ واقعی</span>
          </span>
        ) : (
          <span className="community-caption">
            جای تو توی این جمع خالیه <ArrowUpLeft size={11} />
          </span>
        )}
        {community.demo && (
          <small className="community-demo">تصاویر نمایشی</small>
        )}
      </div>
    </Link>
  );
}
