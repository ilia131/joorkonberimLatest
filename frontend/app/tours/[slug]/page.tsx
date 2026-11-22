import Image from "next/image";
import { notFound } from "next/navigation";
import {
  MapPin,
  Clock3,
  UsersRound,
  Footprints,
  Check,
  X,
  Bus,
} from "lucide-react";
import { type Tour, fa, categories } from "@/lib/data";
import { PageIntro } from "@/components/page-intro";
import { BookingForm } from "@/components/booking-form";
import { ConsultationBanner } from "@/components/home-sections";
import { catalogItem } from "@/lib/catalog-server";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const t = await catalogItem<Tour>(`/tours/${encodeURIComponent(slug)}`);
  return { title: t?.title || "سفر پیدا نشد" };
}
export default async function TourDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const t = await catalogItem<Tour>(`/tours/${encodeURIComponent(slug)}`);
  if (!t) notFound();
  return (
    <>
      <div className="container">
        <PageIntro
          title={t.title}
          eyebrow={t.subtitle}
          items={[{ label: "سفرها", href: "/tours" }, { label: t.title }]}
        />
        <div className="detail-cover">
          <Image src={t.image} alt={t.title} fill priority sizes="90vw" />
          <span className="cover-label">
            <MapPin size={19} />
            {t.destination_name}
          </span>
        </div>
        <div className="detail-grid">
          <div className="detail-content">
            <div className="travel-facts">
              <div>
                <Clock3 />
                <span>
                  <small>مدت همراهی</small>
                  {fa(t.days)} روز و {fa(t.nights)} شب
                </span>
              </div>
              <div>
                <UsersRound />
                <span>
                  <small>اندازهٔ گروه</small>تا {fa(t.capacity)} همسفر
                </span>
              </div>
              <div>
                <Footprints />
                <span>
                  <small>سطح فعالیت</small>
                  {t.difficulty}
                </span>
              </div>
              <div>
                <Bus />
                <span>
                  <small>شروع سفر</small>
                  {t.departure}
                </span>
              </div>
            </div>
            <h2>قصهٔ این سفر</h2>
            <p>{t.description}</p>
            <div className="attraction-list">
              {categories
                .filter((c) => c.id && t.categories.includes(c.id))
                .map((c) => (
                  <span key={c.id}>{c.label}</span>
                ))}
            </div>
            {t.sample && <div className="sample-alert">
              این یک برنامهٔ پیشنهادی با قیمت نمونه است. تاریخ، محل حرکت،
              اقامتگاه، وسیلهٔ سفر و جزئیات خدمات پس از بررسی درخواست، پیش از
              رزرو قطعی به شما اعلام می‌شود.
            </div>}
            <div className="itinerary">
              <h2>روزهایی که پیش رو داریم</h2>
              {t.itinerary.map((step) => (
                <div key={step.day} className="itinerary-step">
                  <span>روز {fa(step.day)}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              ))}
            </div>
            <div className="services-lists">
              <div>
                <h3>همراهِ این سفر</h3>
                <ul>
                  {t.includes.map((s) => (
                    <li key={s}>
                      <Check />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>هزینه‌های جداگانه</h3>
                <ul>
                  {t.excludes.map((s) => (
                    <li key={s}>
                      <X />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="itinerary">
              <h2>قبل از حرکت بدانیم</h2>
              <p>
                کفش مناسب، مدرک شناسایی، بطری آب و داروهای شخصی همراه داشته
                باشید. اگر کودک، سالمند یا همراه با نیاز ویژه دارید، پیش از رزرو
                با مشاور هماهنگ کنید. برنامهٔ طبیعت‌گردی ممکن است با توجه به
                آب‌وهوا و شرایط مسیر تغییر کند.
              </p>
            </div>
          </div>
          <BookingForm tour={t} />
        </div>
      </div>
      <ConsultationBanner />
    </>
  );
}
