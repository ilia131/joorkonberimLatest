import { publicPageMetadata, shareMetadata } from "@/lib/seo";
import { JourneySteps } from "@/components/journey-steps";
import Link from "next/link";
import {
  ArrowLeft,
  WalletCards,
  Sparkles,
  UsersRound,
  Footprints,
  Compass,
  Headphones,
} from "lucide-react";
import { PageIntro } from "@/components/page-intro";
import { ConsultationBanner } from "@/components/home-sections";
export const metadata = { ...publicPageMetadata("/services"),
  ...shareMetadata("/services", "خدمات سفر، تور ویژه و پرداخت اقساطی", "برای تور اختصاصی و پرداخت مرحله‌ای در سفرهای منتخب، خدمات جور کن بریم را ببینید و درباره پیش‌پرداخت، تعداد اقساط و شرایط ضمانت مشاوره بگیرید."),
  description: "برای تور اختصاصی و پرداخت مرحله‌ای در سفرهای منتخب، خدمات جور کن بریم را ببینید و درباره پیش‌پرداخت، تعداد اقساط و شرایط ضمانت مشاوره بگیرید.",
  title: "خدمات سفر، تور ویژه و پرداخت اقساطی" };
const services = [
  {
    icon: Compass,
    title: "تورهای داخلی، با ریتم تو",
    text: "فرهنگ و تاریخ، طبیعت‌گردی، کویر یا جزیره؛ برنامه‌هایی برای سلیقه‌های متفاوت. مدت سفر، سطح فعالیت و خدمات را در صفحهٔ هر برنامه بخوان.",
    href: "/tours",
    link: "پیدا کردن سفر مناسب",
  },
  {
    icon: Sparkles,
    title: "سفر ویژه و اختصاصی",
    text: "برای جمع خانوادگی، گروه دوستان یا یک سفر سازمانی، برنامه را متناسب با نیاز شما بررسی می‌کنیم. نوع اقامت، حمل‌ونقل، راهنما و خدمات ویژه پیش از قرارداد مشخص می‌شوند.",
    href: "/group-request",
    link: "درخواست برنامهٔ اختصاصی",
  },
  {
    icon: WalletCards,
    title: "پرداخت مرحله‌ای برای سفرهای منتخب",
    text: "برای بررسی پرداخت مرحله‌ای در سفرهای منتخب، از فرم مشاوره درخواست ثبت کن. مبلغ پیش‌پرداخت، تعداد اقساط، ضمانت و هر هزینهٔ احتمالی پیش از رزرو اعلام و در قرارداد ثبت می‌شود.",
    href: "/tours?category=installment",
    link: "دیدن سفرهای اقساطی",
  },
  {
    icon: UsersRound,
    title: "گروهت رو جور کن، مقصد با ما",
    text: "مقصدی در ذهن داری که هنوز برنامه‌ای برایش نداریم؟ با ثبت علاقه‌مندی و رسیدن گروه یک مقصد و تاریخ به ۱۵ یا ۲۰ نفر، امکان برگزاری بررسی می‌شود. قیمت و برنامه با اعضای گروه هماهنگ خواهد شد.",
    href: "/group-request",
    link: "پیشنهاد مقصد دلخواه",
  },
  {
    icon: Footprints,
    title: "پیاده‌روی یک‌روزه، مهمان ما",
    text: "برای شروع آشنایی و ساختن یک جمع تازه، برنامهٔ پیاده‌روی رایگان داریم. همراهی راهنما و هماهنگی گروه رایگان است؛ رفت‌وآمد، خوراک و تجهیزات شخصی بر عهدهٔ همراهان است.",
    href: "/tours?category=free",
    link: "قدم اول را بردار",
  },
  {
    icon: Headphones,
    title: "مشاوره، قبل از انتخاب",
    text: "اگر بین چند مقصد مرددی یا برای همراهان خانواده سؤال داری، از شرایطت بگو. زمان سفر، بودجه، توان پیاده‌روی و نیازهای ویژه را با هم بررسی می‌کنیم. ثبت فرم مشاوره رایگان است.",
    href: "/contact",
    link: "گفت‌وگو با مشاور",
  },
];
export default function Services() {
  return (
    <>
      <div className="container">
        <PageIntro
          eyebrow="جزئیاتش با ما، لذتش برای تو"
          title="برای یک سفرِ خوش‌جور."
          description="از انتخاب مقصد تا هماهنگی جزئیات، خدماتی که با نیاز سفرت جور می‌شوند."
        />
        <section className="form-box"><h2>از ثبت‌نام تا درخواست اقساط</h2><JourneySteps/><p>حساب بساز یا وارد شو؛ سفر و تعداد همراهان را انتخاب کن، مشخصات مسافران را ثبت کن و رسید کارت‌به‌کارت را بارگذاری کن.</p><p>در طرح اقساط، سهم پیشنهادی ۵۰٪ اول و ۵۰٪ باقی‌مانده است. سررسید، ضمانت و قرارداد پیش از هر پرداخت باید تأیید شوند. شرایط پرداخت مرحله‌ای را قبل از رزرو با پشتیبانی هماهنگ کن.</p></section><div style={{ paddingBottom: 65 }}>
          {services.map((s) => (
            <section className="service-row" key={s.title}>
              <s.icon />
              <h2>{s.title}</h2>
              <div>
                <p>{s.text}</p>
                <Link href={s.href} className="text-link">
                  {s.link}
                  <ArrowLeft size={17} />
                </Link>
              </div>
            </section>
          ))}
        </div>
      </div>
      <ConsultationBanner />
    </>
  );
}
