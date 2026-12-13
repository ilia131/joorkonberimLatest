"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  MapPin,
  Clock3,
  Heart,
  Check,
} from "lucide-react";
import { Tour, fa, money, dateLabel, pastDeparture, categories } from "@/lib/data";
import { api, APIError, type Page } from "@/lib/api";
import { Reveal } from "./reveal";
export function TourCard({ tour, index = 0 }: { tour: Tour; index?: number }) {
  const [favoriteId, setFavoriteId] = useState<number>();
  const [guestSaved, setGuestSaved] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const action = !tour.capacity || pastDeparture(tour.date) ? "مشاهده جزئیات" : tour.sample ? "برنامه پیشنهادی" : "جزئیات و رزرو";
  const tourPath = `/tours/${tour.id}`;
  const saved = Boolean(favoriteId) || guestSaved;
  useEffect(() => {
    api<Page<{id: number}>>(`/v1/dashboard/favorites/?tour__slug=${encodeURIComponent(tour.id)}`)
      .then((result) => setFavoriteId(result.results[0]?.id))
      .catch(() => {
        try { setGuestSaved(JSON.parse(localStorage.getItem("jb-favorites") || "[]").includes(tour.id)); } catch {}
      });
  }, [tour.id]);
  async function toggle() {
    setBusy(true);
    setError("");
    try {
      if (favoriteId) {
        await api(`/v1/dashboard/favorites/${favoriteId}/`, undefined, "DELETE");
        setFavoriteId(undefined);
      } else {
        const result = await api<{id: number}>("/v1/dashboard/favorites/", {tour: tour.id});
        setFavoriteId(result.id);
      }
      setGuestSaved(false);
    } catch (err) {
      if (err instanceof APIError && err.status === 401) {
        try {
          const stored: string[] = JSON.parse(localStorage.getItem("jb-favorites") || "[]");
          localStorage.setItem("jb-favorites", JSON.stringify(guestSaved ? stored.filter((id) => id !== tour.id) : [...new Set([...stored, tour.id])]));
          setGuestSaved(!guestSaved);
        } catch { setError("ذخیره علاقه‌مندی انجام نشد."); }
      } else { setError((err as Error).message); }
    } finally { setBusy(false); }
  }
  return (
    <article className={`tour-card tour-position-${index % 3}`}>
      <div className="tour-photo">
        <Link href={tourPath} tabIndex={-1} aria-hidden="true">
          <Image
            src={tour.image}
            alt={tour.title}
            fill
            sizes="(max-width: 640px) 92vw, (max-width: 980px) 45vw, 34vw"
          />
        </Link>
        <span className="tour-badge">
          {tour.categories.includes("free")
            ? "مهمان ما"
            : tour.categories.includes("nowruz")
              ? "نوروز ۱۴۰۶"
              : tour.installment
                ? "امکان پرداخت اقساطی"
                : "یک تجربهٔ تازه"}
        </span>
        <button
          className={`favorite ${saved ? "saved" : ""}`}
          aria-label={
            saved ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"
          }
          aria-pressed={saved}
          onClick={toggle}
          disabled={busy}
        >
          <Heart size={18} fill={saved ? "currentColor" : "none"} />
        </button>
        <span className="tour-photo-caption">
          <MapPin size={13} />
          {tour.destination_name}
        </span>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="tour-meta">
        <span>
          {fa(tour.days)} روز و {fa(tour.nights)} شب
        </span>
        <span>{tour.sample ? "تاریخ پیشنهادی" : "حرکت"} {dateLabel(tour.date)}</span>
      </div>
      <h3>
        <Link href={tourPath}>{tour.title}</Link>
      </h3>
      <p className="tour-subtitle">{tour.subtitle}</p>
      {tour.includes.length > 0 && (
        <p className="tour-card-services">خدمات سفر: {tour.includes.slice(0, 2).join("، ")}</p>
      )}
      <div className="tour-price">
        <span>
          <small>{tour.sample ? "هزینهٔ نمونه، هر نفر" : "هزینهٔ هر نفر"}</small>
          <strong>{money(tour.price)}</strong>
          {tour.price > 0 && <span className="currency"> تومان</span>}
        </span>
        <Link
          href={tourPath}
          className="tour-card-link"
          aria-label={`${action} ${tour.title}`}
        >
          {action}
        </Link>
      </div>
    </article>
  );
}
export function FeaturedTours() {
  const [tours, setTours] = useState<Tour[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    api<Tour[]>("/tours")
      .then((items) => {
        setTours(items);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);
  const [category, setCategory] = useState("");
  const filtered = tours.filter(
    (t) => !category || t.categories.includes(category),
  );
  return (
    <section className="section featured-section container" id="journeys">
      <Reveal>
        <div className="section-heading">
          <div>
            <span className="eyebrow">چمدونت رو آماده کن</span>
            <h2>
              سفر بعدی، <span className="soft-word">کجا بریم؟</span>
            </h2>
            <p>یک حال خوب، جایی همین نزدیکی‌ها منتظرته.</p>
          </div>
          <Link href="/tours" className="text-link">
            همهٔ سفرها <ArrowLeft size={18} />
          </Link>
        </div>
      </Reveal>
      <div className="category-tabs" role="group" aria-label="دسته‌بندی سفرها">
        {categories.slice(0, 7).map((c) => (
          <button
            key={c.id}
            className={category === c.id ? "active" : ""}
            onClick={() => setCategory(c.id)}
            aria-pressed={category === c.id}
          >
            {c.label}
          </button>
        ))}
      </div>
      {status === "loading" && <p role="status">در حال دریافت سفرها…</p>}
      {status === "error" && (
        <p role="status">فهرست سفرها فعلاً در دسترس نیست. <Link href="/contact">از مشاور سفر بپرسید</Link>.</p>
      )}
      {status === "ready" && filtered.length === 0 && (
        <p role="status">
          {category ? "در این دسته فعلاً سفری برای نمایش نداریم." : "فعلاً سفری برای نمایش نداریم."}{" "}
          <Link href="/group-request">سفر دلخواهتان را پیشنهاد دهید</Link>.
        </p>
      )}
      <div className="editorial-tours">
        {filtered.slice(0, 6).map((t, i) => (
          <Reveal key={t.id}>
            <TourCard tour={t} index={i} />
          </Reveal>
        ))}
      </div>
      {filtered.some((tour) => tour.sample) && <p className="sample-note">
        در تورهای دارای قیمت نمونه، تاریخ حرکت و هزینه نهایی را پیش از پرداخت با مشاور بررسی کنید.
      </p>}
    </section>
  );
}
export function SectionHeading({
  eyebrow,
  title,
  description,
  href,
  link,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  href?: string;
  link?: string;
}) {
  return (
    <div className="section-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {href && (
        <Link href={href} className="text-link">
          {link || "بیشتر ببین"}
          <ArrowLeft size={18} />
        </Link>
      )}
    </div>
  );
}
