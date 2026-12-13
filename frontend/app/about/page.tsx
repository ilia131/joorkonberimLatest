import { publicPageMetadata, shareMetadata } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Leaf, Compass, HeartHandshake } from "lucide-react";
import { PageIntro } from "@/components/page-intro";
import { ConsultationBanner } from "@/components/home-sections";
export const metadata = { ...publicPageMetadata("/about"),
  ...shareMetadata("/about", "داستان جور کن بریم", "داستان شکل‌گیری جور کن بریم را بخوانید و با نگاه ما به سفرهای گروهی در ایران، از اولین پیشنهاد مقصد تا همراه شدن با همسفرها، آشنا شوید."),
  description: "داستان شکل‌گیری جور کن بریم را بخوانید و با نگاه ما به سفرهای گروهی در ایران، از اولین پیشنهاد مقصد تا همراه شدن با همسفرها، آشنا شوید.",
  title: "داستان جور کن بریم" };
export default function About() {
  return (
    <>
      <div className="container">
        <PageIntro
          eyebrow="سلام، ما جور کن بریم هستیم"
          title="بعضی قرارها، به سفر می‌رسن."
        />
        <div className="about-intro">
          <div>
            <h2>
              از «یه روز بریم»
              <br />
              تا «چه خوب شد رفتیم».
            </h2>
            <p>
              خیلی از سفرها با یک جمله شروع می‌شوند: «یه روز باید اینجا رو
              ببینیم.» جور کن بریم برای نزدیک‌تر کردن همین روزهاست؛ برای دیدن
              ایران، همراه شدن با آدم‌های تازه و فرصت دادن به خاطره‌هایی که هنوز
              ساخته نشده‌اند.
            </p>
            <p>
              ما سفر را فقط رسیدن به مقصد نمی‌بینیم. راه، خوراک محلی، گفت‌وگو با
              میزبان و یک مکث کوتاه جلوی منظره، همه بخشی از تجربه‌اند. دوست
              داریم پیش از انتخاب، تصویر روشنی از برنامه و شرایط داشته باشی.
            </p>
            <Link href="/contact" className="text-link">
              بیشتر با هم حرف بزنیم
              <ArrowLeft size={17} />
            </Link>
          </div>
          <div className="detail-cover">
            <Image
              src="/images/forest.webp"
              alt="جنگل‌های هیرکانی ایران در مه"
              fill
              priority
              sizes="(max-width:760px) 90vw, 45vw"
            />
          </div>
        </div>
        <div
          className="ways-grid"
          style={{
            paddingBottom: 70,
            gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
          }}
        >
          {[
            {
              icon: Compass,
              title: "شفافیت، قبل از حرکت",
              text: "برنامه، هزینه، خدمات و شرایط پیش از تصمیم نهایی مشخص می‌شوند.",
            },
            {
              icon: HeartHandshake,
              title: "همراهی، در تمام مسیر",
              text: "از اولین سؤال تا هماهنگی‌های سفر، گفت‌وگو را باز نگه می‌داریم.",
            },
            {
              icon: Leaf,
              title: "احترام، به میزبان و طبیعت",
              text: "سبک‌تر سفر می‌کنیم؛ با توجه به مردم محلی و جایی که مهمانش هستیم.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <div className="way-item" key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </div>
      <ConsultationBanner />
    </>
  );
}
