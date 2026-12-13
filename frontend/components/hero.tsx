"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Image from "./photo";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpLeft,
  MapPin,
  CalendarDays,
  UsersRound,
  Search,
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
  MoveUpRight,
  Leaf,
  BusFront,
  TrainFront,
  Plane,
} from "lucide-react";
import { DateField } from "./date-field";
import { TravelerCommunity } from "./traveler-community";
import { api } from "@/lib/api";
import { destinations, fa } from "@/lib/data";
const defaultSlides = [
  {
    image: "iran-train",
    title: "با قطار، از دلِ کوه و جنگل",
    region: "راه‌آهن شمال؛ تماشای ایران از پنجره",
    link: "mazandaran",
  },
  {
    image: "yazd-sun",
    title: "یزد؛ شهر بادگیرها",
    region: "در امتداد کوچه‌های آفتابی",
    link: "yazd",
  },
  {
    image: "forest",
    title: "گیلان؛ یک نفسِ سبز",
    region: "آرام، میان جنگل‌های هیرکانی",
    link: "gilan",
  },
  {
    image: "iran-bus",
    title: "جاده، همسفر، خاطره",
    region: "از پاسارگاد تا قصه‌های تازهٔ ایران",
    link: "shiraz",
  },
  {
    image: "sea",
    title: "کیش؛ به وقت آبیِ دریا",
    region: "قرارمان، کنار خلیج فارس",
    link: "kish",
  },
  {
    image: "iran-plane",
    title: "از آسمان، به یک حالِ خوب",
    region: "سفرهای دورتر، فرصت‌های تازه‌تر",
    link: "kish",
  },
  {
    image: "waterfall",
    title: "لرستان؛ صدای زندگی",
    region: "در جست‌وجوی آبشارهای زاگرس",
    link: "lorestan",
  },
  {
    image: "road",
    title: "البرز؛ خودِ راه، مقصد است",
    region: "پیچ‌وخم جاده‌های شمال",
    link: "mazandaran",
  },
  {
    image: "hormuz",
    title: "هرمز؛ رنگی‌تر از خیال",
    region: "یک جزیره، هزار رنگ",
    link: "hormuz",
  },
  {
    image: "desert",
    title: "شهداد؛ سکوتِ کویر",
    region: "جایی میان زمین و ستاره‌ها",
    link: "kerman",
  },
 ].map((slide) => ({...slide, image: `/images/${slide.image}.webp`, link: `/destinations/${slide.link}`}));
type Banner = {id: number; title: string; description: string; image: string; link: string};
export function RouteLine({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`route-line ${className}`}
      viewBox="0 0 440 100"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M1 55C70-25 111 115 189 55S310-2 367 55s60 13 73 0"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeDasharray="6 8"
      />
      <circle cx="188" cy="56" r="5" fill="currentColor" />
      <path d="m366 36-5-10 10 1-5 9Z" fill="currentColor" />
    </svg>
  );
}
export function SearchBar() {
  const router = useRouter();
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState("");
  const [travelers, setTravelers] = useState("2");
  function search(e: React.FormEvent) {
    e.preventDefault();
    const p = new URLSearchParams();
    if (destination) p.set("destination", destination);
    if (date) p.set("date", date);
    p.set("travelers", travelers);
    router.push(`/tours?${p}`);
  }
  return (
    <form className="trip-search" onSubmit={search}>
      <div className="search-field">
        <MapPin size={20} />
        <div>
          <label htmlFor="search-destination">دلت کجا می‌خواد بره؟</label>
          <select
            id="search-destination"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
          >
            <option value="">همه جای ایران</option>
            {destinations.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="search-field">
        <CalendarDays size={20} />
        <div>
          <label htmlFor="search-date">کی راه بیفتیم؟</label>
          <DateField id="search-date" value={date} onChange={setDate} />
        </div>
      </div>
      <div className="search-field">
        <UsersRound size={20} />
        <div>
          <label htmlFor="search-travelers">چند نفر همسفریم؟</label>
          <select
            id="search-travelers"
            value={travelers}
            onChange={(e) => setTravelers(e.target.value)}
          >
            {Array.from({ length: 20 }, (_, i) => (
              <option key={i} value={i + 1}>
                {fa(i + 1)} مسافر
              </option>
            ))}
          </select>
        </div>
      </div>
      <button className="button search-button" type="submit">
        <Search size={19} />
        جست‌وجوی سفر
      </button>
    </form>
  );
}
export function Hero() {
  const [index, setIndex] = useState(0);
  const [banners, setBanners] = useState<Banner[]>([]);
  useEffect(() => { api<Banner[]>("/v1/content/banners/").then(setBanners).catch(() => {}); }, []);
  const slides = [...banners.map((banner) => ({
    ...banner, region: banner.description,
    link: /^\/(?![\/\\])/.test(banner.link) || banner.link.startsWith("https://") ? banner.link : "",
  })), ...defaultSlides];
  const [paused, setPaused] = useState(true);
  const photo = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = photo.current;
    if (!node) return;
    let onScreen = true;
    const update = () => setVisible(onScreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; update(); });
    observer.observe(node);
    document.addEventListener("visibilitychange", update);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", update); };
  }, []);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(q.matches);
    const change = () => setReduced(q.matches);
    q.addEventListener("change", change);
    return () => q.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (paused || reduced || !visible) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % slides.length), 6500);
    return () => clearInterval(t);
  }, [paused, reduced, visible, slides.length]);
  const slide = slides[index];
  return (
    <section className="hero-section">
      <div className="hero container">
        <div className="hero-copy">
          <span className="eyebrow">
            <span />
            ایران، نزدیک‌تر از همیشه
          </span>
          <h1>
            یه سفر خوب،
            <br />
            <span>
              جور کن <i>بریم.</i>
            </span>
          </h1>
          <p>
            از کوچه‌های یزد تا آبیِ خلیج فارس؛
            <br />
            تو فقط حال‌وهوای سفرت رو بگو،
            <br className="desktop-break" /> باقی‌اش رو با هم جور می‌کنیم.
          </p>
          <div className="hero-cta">
            <Link href="/tours" className="button">
              دیدن تورها و قیمت‌ها <ArrowLeft size={19} />
            </Link>
            <Link className="hero-advice" href="/contact">مشاوره سفر</Link>
          </div>
          <div className="hero-community">
            <TravelerCommunity />
          </div>
        </div>
      </div>
        <div className="hero-art">
          <div className="hero-photo" ref={photo}>
            <div className="transport-tabs" aria-label="تصاویر شیوه‌های سفر">
              {[
                { label: "قطار", icon: TrainFront, slide: 0 },
                { label: "اتوبوس", icon: BusFront, slide: 3 },
                { label: "هواپیما", icon: Plane, slide: 5 },
              ].map(({label, icon: Icon, slide: target}) => <button key={label} onClick={()=>{setPaused(true);setIndex(banners.length + target)}} aria-pressed={index===banners.length + target}><Icon size={15}/>{label}</button>)}
              {reduced ? <button aria-label="تصویر بعدی" onClick={()=>setIndex(i=>(i+1)%slides.length)}><ChevronLeft size={16}/></button> :
              <button aria-label={paused ? "پخش تصاویر" : "توقف تصاویر"} onClick={()=>setPaused(!paused)}>{paused ? <Play size={16}/> : <Pause size={16}/>}</button>}
            </div>
            <div className={`slide direction-${index % 4}`} key={index}>
              <Image
                src={slide.image}
                unoptimized={slide.image.startsWith("/media/")}
                alt={slide.title}
                fill
                loading="eager"
                priority={index === 0}
                sizes="100vw"
                quality={85}
              />
            </div>
            <div className="photo-shade" />
            <div className="slide-caption">
              <MapPin size={20} />
              <div>
                {slide.link ? <Link href={slide.link}>{slide.title}</Link> : <span>{slide.title}</span>}
                <small>{slide.region}</small>
              </div>
            </div>

          </div>
        </div>
      <div className="search-container container">
        <SearchBar />
      </div>
      <div className="marquee" aria-label="ویژگی‌های سفر">
        <div>
          {Array.from({ length: 3 }, (_, i) => (
            <span className="marquee-set" key={i} aria-hidden={i > 0}>
              {[
                "سفرهای کوچک، خاطره‌های بزرگ",
                "راهنمای محلی",
                "اقامت‌های باصفا",
                "از شمال تا جنوب",
                "سفر، به سبک تو",
                "با هم، مسئولانه سفر کنیم",
              ].map((t) => (
                <span key={t}>
                  {t}
                  <span className="marquee-star">✳</span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

