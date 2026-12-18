import { publicPageMetadata } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Leaf } from "lucide-react";
import { type Destination, type Tour } from "@/lib/data";
import { catalogItem } from "@/lib/catalog-server";
import { Breadcrumb } from "@/components/page-intro";
import { TourCard, SectionHeading } from "@/components/tour-ui";
import { ConsultationBanner } from "@/components/home-sections";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const destination = await catalogItem<Destination>(`/destinations/${encodeURIComponent(slug)}`);
  if (!destination) return { title: "مقصد پیدا نشد" };
  return {
    title: destination.name,
    description: destination.description,
    ...publicPageMetadata(`/destinations/${encodeURIComponent(destination.id)}`),
  };
}
export default async function DestinationDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const d = await catalogItem<Destination>(`/destinations/${encodeURIComponent(slug)}`);
  if (!d) notFound();
  const related = (await catalogItem<Tour[]>("/tours") ?? []).filter((t) => t.destination === d.id);
  return (
    <>
      <div className="container">
        <div className="page-intro">
          <Breadcrumb
            items={[
              { label: "مقصدها", href: "/destinations" },
              { label: d.name },
            ]}
          />
        </div>
        <div className="destination-intro">
          <div>
            <span className="eyebrow">{d.region}</span>
            <h1>{d.name}</h1>
            <h2>{d.tagline}</h2>
            <p>{d.description}</p>
            <div className="eyebrow">
              <Leaf size={16} />
              فصل پیشنهادی: {d.best_season}
            </div>
            <div className="attraction-list">
              {d.attractions.map((a) => (
                <span key={a}>{a}</span>
              ))}
            </div>
            <Link href={`/tours?destination=${d.id}`} className="text-link">
              سفرهای این مقصد
              <ArrowLeft size={17} />
            </Link>
          </div>
          <div className="detail-cover">
            <Image
              src={d.image}
              alt={d.name}
              fill
              priority
              sizes="(max-width:760px) 90vw, 45vw"
            />
          </div>
        </div>
        <section className="section" style={{ paddingTop: 10 }}>
          <SectionHeading
            eyebrow="با هم به مقصد برسیم"
            title={`سفر به ${d.name}`}
          />
          {related.length ? (
            <div className="tour-results" style={{ maxWidth: 850 }}>
              {related.map((t, i) => (
                <TourCard tour={t} index={i} key={t.id} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h2>سفر بعدی اینجا را با هم جور کنیم.</h2>
              <p>مقصد و زمان دلخواهت را در درخواست گروهی ثبت کن.</p>
              <Link
                href={`/group-request?destination=${encodeURIComponent(d.name)}`}
                className="button"
              >
                پیشنهاد سفر به {d.name}
                <ArrowLeft size={17} />
              </Link>
            </div>
          )}
        </section>
      </div>
      <ConsultationBanner />
    </>
  );
}
