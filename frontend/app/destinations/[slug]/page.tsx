import { guideFor } from "@/lib/trip-guides";
import styles from "./guide.module.css";
import { publicPageMetadata, shareMetadata } from "@/lib/seo";
import Image from "@/components/photo";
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
  const guide = guideFor(destination.id);
  return {
    title: guide ? `راهنمای سفر به ${destination.name} | ${guide.title}` : destination.name,
    description: guide ? `برای سفر به ${destination.name} چقدر وقت بگذاریم؟ برنامه پیشنهادی در ${guide.duration}، ${guide.title}، نکات رفت‌وآمد و راه‌های درخواست سفر را ببینید.` : destination.description,
    ...publicPageMetadata(`/destinations/${encodeURIComponent(destination.id)}`),
  ...shareMetadata(`/destinations/${encodeURIComponent(destination.id)}`,  guide ? `راهنمای سفر به ${destination.name} | ${guide.title}` : destination.name, guide ? `برای سفر به ${destination.name} چقدر وقت بگذاریم؟ برنامه پیشنهادی در ${guide.duration}، ${guide.title}، نکات رفت‌وآمد و راه‌های درخواست سفر را ببینید.` : destination.description, destination.image),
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
  const guide = guideFor(d.id);
  const requestPath = `/group-request?destination=${encodeURIComponent(d.name)}`;
  const tours = await catalogItem<Tour[]>("/tours");
  const related = (tours ?? []).filter((t) => t.destination === d.id);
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
            <Link href={related.length ? "#destination-tours" : tours ? requestPath : `/tours?destination=${encodeURIComponent(d.id)}`} className="text-link">
              {related.length ? "مشاهده برنامه‌های سفر" : tours ? `پیشنهاد سفر به ${d.name}` : "جست‌وجوی تورها"}
              <ArrowLeft size={17} />
            </Link>
          </div>
          <div className="detail-cover">
            <Image
              src={d.image}
              alt={d.name}
              fill
              loading="eager"
              priority
              sizes="(max-width:760px) 90vw, 45vw"
            />
          </div>
        </div>
        {guide && (
          <section className={styles.guide} aria-labelledby="guide-title">
            <span className={styles.badge}>زمان پیشنهادی در مقصد · {guide.duration}</span>
            <h2 id="guide-title">{guide.title}</h2>
            <div className={styles.route}>
              <div><h3>از کجا شروع کنیم؟</h3><p>{guide.first}</p></div>
              <div><h3>ادامه مسیر</h3><p>{guide.next}</p></div>
            </div>
            <Link href={`/journal/${guide.article}`}>{guide.label} <ArrowLeft size={16} aria-hidden="true" /></Link>
          </section>
        )}
        <section id="destination-tours" tabIndex={-1} className="section" style={{ paddingTop: 10, scrollMarginTop: 110 }}>
          <SectionHeading
            eyebrow="با هم به مقصد برسیم"
            title={`سفر به ${d.name}`}
          />
          {!tours ? <p>فهرست تورها فعلاً در دسترس نیست. <Link href="/contact">با مشاور سفر تماس بگیرید</Link>.</p> : related.length ? (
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
                href={requestPath}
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
