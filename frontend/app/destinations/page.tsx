import { publicPageMetadata, shareMetadata } from "@/lib/seo";
import Image from "@/components/photo";
import Link from "next/link";
import { ArrowUpLeft } from "lucide-react";
import { type Destination } from "@/lib/data";
import { catalogItem } from "@/lib/catalog-server";
import { PageIntro } from "@/components/page-intro";
import { ConsultationBanner } from "@/components/home-sections";
export const metadata = { ...publicPageMetadata("/destinations"),
  ...shareMetadata("/destinations", "مقصدهای دیدنی ایران", "از خانه‌های تاریخی کاشان و کوچه‌های یزد تا سواحل قشم و هرمز، مقصدهای سفر در ایران را بشناسید و برای برنامه‌ریزی سفر سراغ راهنمای هر مقصد بروید."),
  description: "از خانه‌های تاریخی کاشان و کوچه‌های یزد تا سواحل قشم و هرمز، مقصدهای سفر در ایران را بشناسید و برای برنامه‌ریزی سفر سراغ راهنمای هر مقصد بروید.",
  title: "مقصدهای دیدنی ایران" };
export default async function Destinations() {
  const destinations = await catalogItem<Destination[]>("/destinations") ?? [];
  return (
    <>
      <div className="container">
        <PageIntro
          eyebrow="یک ایران، هزار جور تماشا"
          title="به کجای ایران دل ببندیم؟"
          description="کویر، دریا، جنگل یا یک شهر پر از قصه؛ هر گوشهٔ این نقشه، شروع یک سفر تازه است."
        />
        <div className="destination-index">
          {destinations.map((d) => (
            <Link
              href={`/destinations/${d.id}`}
              className="destination-tile"
              key={d.id}
            >
              <Image
                src={d.image}
                alt={d.name}
                fill
                sizes="(max-width:760px) 45vw, 30vw"
              />
              <div className="tile-overlay" />
              <div className="tile-caption">
                <div>
                  <small>{d.region}</small>
                  <h3>{d.name}</h3>
                  <p>{d.tagline}</p>
                </div>
                <span className="tile-arrow">
                  <ArrowUpLeft size={20} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
      <ConsultationBanner />
    </>
  );
}
