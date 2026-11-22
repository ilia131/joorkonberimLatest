import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpLeft,
  ArrowLeft,
  Headphones,
  Compass,
  ShieldCheck,
  WalletCards,
  Footprints,
  Sparkles,
  Check,
  Leaf,
  UsersRound,
  CalendarDays,
  MoveUpRight,
} from "lucide-react";
import { type Destination, articles, fa } from "@/lib/data";
import { catalogItem } from "@/lib/catalog-server";
import { Reveal, TypedText } from "./reveal";
import { TravelerCommunity } from "./traveler-community";
import { SectionHeading } from "./tour-ui";
export async function DestinationGallery() {
  const destinations = await catalogItem<Destination[]>("/destinations") ?? [];
  return (
    <section className="destination-section section">
      <div className="container">
        <Reveal>
          <SectionHeading
            eyebrow="هر گوشه، یک قصه"
            title="ایران، تمام نمی‌شود."
            description="از خاکِ گرم جنوب تا مهِ خنک شمال، کجای نقشه صدات می‌زنه؟"
            href="/destinations"
            link="روی نقشهٔ سفر"
          />
        </Reveal>
        <div className="destination-gallery">
          {[
            destinations[1],
            destinations[4],
            destinations[3],
            destinations[2],
          ].filter(Boolean).map((d, i) => (
            <Link
              className={`destination-tile tile-${i}`}
              href={`/destinations/${d.id}`}
              key={d.id}
            >
              <Image
                src={d.image}
                alt={d.name}
                fill
                sizes="(max-width: 760px) 85vw, 33vw"
              />
              <div className="tile-overlay" />
              <div className="tile-caption">
                <span>
                  <small>{d.region}</small>
                  <h3>{d.name}</h3>
                  <p>{d.tagline}</p>
                </span>
                <span className="tile-arrow">
                  <ArrowUpLeft size={21} />
                </span>
              </div>
            </Link>
          ))}
        </div>
        <div className="destination-links">
          {destinations
            .filter(
              (d) => !["isfahan", "gilan", "qeshm", "shiraz"].includes(d.id),
            )
            .map((d) => (
              <Link href={`/destinations/${d.id}`} key={d.id}>
                {d.name}
                <ArrowUpLeft size={13} />
              </Link>
            ))}
        </div>
      </div>
    </section>
  );
}
export function TravelWays() {
  return (
    <section className="section ways-section container">
      <Reveal>
        <SectionHeading
          eyebrow="سفر، اندازهٔ حال تو"
          title="هر کسی یه جور سفر می‌کنه."
          description="خانوادگی، دسته‌جمعی یا با چاشنی غافلگیری؛ راه خودت رو پیدا کن."
        />
      </Reveal>
      <div className="ways-grid">
        <Link href="/tours?category=family" className="way-item">
          <UsersRound />
          <span className="way-number">با عزیزترین‌ها</span>
          <h3>خاطره‌های خانوادگی</h3>
          <p>ریتم آرام‌تر، اقامت راحت‌تر و وقت بیشتر برای با هم بودن.</p>
          <ArrowUpLeft className="way-arrow" />
        </Link>
        <Link href="/tours?category=installment" className="way-item">
          <WalletCards />
          <span className="way-number">با خیالِ راحت‌تر</span>
          <h3>الان سفر، پرداخت مرحله‌ای</h3>
          <p>طرح‌های اقساطی منتخب، با شرایط روشن پیش از رزرو.</p>
          <ArrowUpLeft className="way-arrow" />
        </Link>
        <Link href="/tours?category=surprise" className="way-item">
          <Sparkles />
          <span className="way-number">با چاشنیِ هیجان</span>
          <h3>مقصد؟ بذار سورپرایز باشه!</h3>
          <p>حال‌وهوای سفر رو می‌دونی، اسم مقصد یه راز می‌مونه.</p>
          <ArrowUpLeft className="way-arrow" />
        </Link>
        <Link href="/tours?category=free" className="way-item">
          <Footprints />
          <span className="way-number">با قدم‌های کوچک</span>
          <h3>یه روز سبز، مهمان ما</h3>
          <p>پیاده‌روی‌های رایگان برای آشنایی با همسفرهای تازه.</p>
          <ArrowUpLeft className="way-arrow" />
        </Link>
      </div>
    </section>
  );
}
export function TrustSection() {
  return (
    <section className="trust-section section container">
      <div className="trust-art">
        <Image
          src="/images/waterfall.webp"
          alt="آبشار بیشه در طبیعت لرستان"
          fill
          sizes="(max-width:760px) 92vw, 46vw"
        />
        <div className="trust-photo-note">
          <Leaf size={23} />
          <span>
            حالِ خوبِ سفر،
            <br />
            حالِ خوبِ زمین.
          </span>
        </div>
        <div className="trust-community-shade" aria-hidden="true" />
        <div className="trust-community">
          <TravelerCommunity variant="photo" />
        </div>
        <div className="trust-small-photo">
          <Image
            src="/images/yazd.webp"
            alt="معماری خشتی یزد"
            fill
            sizes="180px"
          />
        </div>
      </div>
      <div className="trust-copy">
        <span className="eyebrow">از قبلِ حرکت، تا بعدِ خاطره‌ها</span>
        <h2>
          سفر خوب،
          <br />
          <span className="soft-word">اتفاقی نیست.</span>
        </h2>
        <p>
          جزئیات کوچیک، سفرهای بزرگ رو می‌سازن. از انتخاب مسیر تا هماهنگی اقامت،
          برای هر قدم کنار همیم.
        </p>
        <div className="trust-points">
          {[
            {
              icon: ShieldCheck,
              title: "برنامهٔ روشن، انتخاب مطمئن",
              text: "خدمات، هزینه‌ها و شرایط سفر را پیش از تصمیم نهایی می‌دانید.",
            },
            {
              icon: Headphones,
              title: "یک همراه، پیش و در طول سفر",
              text: "برای پرسیدن، راهنمایی گرفتن و هماهنگی، تنها نمی‌مانید.",
            },
            {
              icon: Compass,
              title: "نزدیک‌تر به زندگی محلی",
              text: "سفرهایی برای دیدن، شنیدن و آشنایی با قصه‌های هر مقصد.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <div className="trust-point" key={title}>
              <span>
                <Icon size={21} />
              </span>
              <div>
                <h3>
                  <TypedText text={title} />
                </h3>
                <p>{text}</p>
              </div>
            </div>
          ))}
        </div>
        <Link href="/about" className="text-link">
          بیشتر با هم آشنا بشیم <ArrowLeft size={17} />
        </Link>
      </div>
    </section>
  );
}
export function GroupBanner() {
  return (
    <section className="group-banner section">
      <div className="container group-inner">
        <div>
          <span className="eyebrow">تو بگو کجا، ما جور می‌کنیم</span>
          <h2>
            این سفر، جای خالی داره.
            <br />
            <span>جای تو و همسفرهات.</span>
          </h2>
          <p>
            توری که می‌خوای رو پیدا نکردی؟ مقصد و تعداد نفرات رو بگو.
            <br />
            با رسیدن به حدنصاب ۱۵ یا ۲۰ نفر، برنامهٔ گروه رو هماهنگ می‌کنیم.
          </p>
          <Link href="/group-request" className="button">
            پیشنهاد سفر من <ArrowLeft size={18} />
          </Link>
        </div>
        <div className="group-art">
          <div className="group-community">
            <TravelerCommunity variant="side" />
          </div>
          <div className="group-ticket">
            <span className="ticket-top">
              <Compass size={24} />
              <span>بلیتِ یک حال خوب</span>
            </span>
            <h3>مقصد: انتخابِ شما</h3>
            <div className="ticket-dashed" />
            <div className="ticket-bottom">
              <span>
                همسفرها
                <br />
                <strong>۱۵ تا ۲۰ نفر</strong>
              </span>
              <span>
                زمان حرکت
                <br />
                <strong>با هماهنگی شما</strong>
              </span>
              <ArrowUpLeft size={26} />
            </div>
            <div className="ticket-stamp">
              جور کن
              <br />
              بریم!
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
export function JournalPreview() {
  return (
    <section className="section container journal-section">
      <Reveal>
        <SectionHeading
          eyebrow="قبل از رفتن، بخون"
          title="از دفترِ سفر ما"
          description="قصه‌ها و راهنماهایی برای بهتر سفر کردن."
          href="/journal"
          link="ورق زدن مجله"
        />
      </Reveal>
      <div className="journal-grid">
        {articles.slice(0, 3).map((a) => (
          <Link href={`/journal/${a.id}`} className="journal-item" key={a.id}>
            <div className="journal-photo">
              <Image
                src={a.image}
                alt={a.title}
                fill
                sizes="(max-width:760px) 92vw, 33vw"
              />
            </div>
            <div className="journal-meta">
              <span>{a.category}</span>
              <span>{fa(a.read_time)} دقیقه مطالعه</span>
            </div>
            <h3>
              {a.title}
              <ArrowUpLeft size={20} />
            </h3>
            <p>{a.excerpt}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
export function ConsultationBanner() {
  return (
    <section className="consultation-banner container">
      <Image src="/images/sea.webp" alt="دریای آرام جزیره کیش" fill sizes="90vw" className="consult-sea" />
      <div>
        <span className="eyebrow">گاهی سفر با یک گفت‌وگو شروع می‌شه</span>
        <h2>هنوز نمی‌دونی کجا بری؟</h2>
        <p>از حال‌وهوا و بودجه‌ات بگو؛ با هم یه سفر مناسب پیدا می‌کنیم.</p>
      </div>
      <Link href="/contact" className="button">
        گفت‌وگو با مشاور سفر <ArrowUpLeft size={20} />
      </Link>
    </section>
  );
}
export async function FAQ() {
  const questions = await catalogItem<{id: number; question: string; answer: string}[]>("/v1/content/faq/") ?? [];
  if (!questions.length) return null;
  return (
    <section className="section faq-section container">
      <div>
        <span className="eyebrow">خوبِ سفر، با خیال راحت</span>
        <h2>شاید سؤال تو هم باشه.</h2>
        <p>
          هنوز چیزی برات مبهمه؟
          <br />
          برای شنیدن سؤال‌هات اینجاییم.
        </p>
        <Link href="/contact" className="text-link">
          از ما بپرس <ArrowLeft size={17} />
        </Link>
      </div>
      <div className="faq-list">
        {questions.map(({ id, question, answer }) => (
          <details key={id}>
            <summary>
              {question}
              <span>+</span>
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
