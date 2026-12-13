import {Schema} from "@/components/schema";
import {siteUrl} from "@/lib/seo";
import Image from "@/components/photo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock3, ArrowLeft } from "lucide-react";
import { articles, fa } from "@/lib/data";
import { PageIntro } from "@/components/page-intro";
import { ConsultationBanner } from "@/components/home-sections";
import { publicPageMetadata, shareMetadata } from "@/lib/seo";

const relatedLinks: Record<string, { title: string; href: string }[]> = {
  "yazd-weekend": [{title:"مسیر دو روزه یزد",href:"/destinations/yazd"},{title:"سفر به کاشان",href:"/destinations/kashan"}],
  "south-islands": [{title:"راهنمای قشم و هرمز",href:"/destinations/qeshm"},{title:"گردش یک‌روزه در هرمز",href:"/destinations/hormuz"}],
  "packing-light": [{title:"برنامه سفر به کیش",href:"/destinations/kish"},{title:"راهنمای سفر به کرمان",href:"/destinations/kerman"}],
  "family-trip": [{title:"گشت خانوادگی در اصفهان",href:"/destinations/isfahan"},{title:"مسیر سفر به مازندران",href:"/destinations/mazandaran"}],
  "rudkhan-castle-day-trip": [
    { title: "آشنایی با مقصد گیلان", href: "/destinations/gilan" },
    { title: "پیشنهاد سفر به گیلان", href: "/group-request?destination=گیلان" },
  ],
  "oudlajan-walking-guide": [
    { title: "جست‌وجوی تورهای عودلاجان", href: `/tours?q=${encodeURIComponent("عودلاجان")}` },
    { title: "پیشنهاد گشت گروهی در تهران", href: "/group-request" },
  ],
  "choosing-a-day-tour": [
    { title: "مقایسهٔ تورهای طبیعت‌گردی", href: "/tours?category=nature" },
    { title: "دیدن تورهای تاریخی و فرهنگی", href: "/tours?category=culture" },
  ],
};

export function generateStaticParams() {
  return articles.map((a) => ({ slug: a.id }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = articles.find((entry) => entry.id === slug);
  if (!article) return { title: "مجلهٔ سفر" };

  return {
    title: article.title,
    description: article.excerpt,
    ...publicPageMetadata(`/journal/${article.id}`),
  ...shareMetadata(`/journal/${article.id}`,  article.title, article.excerpt, article.image, true),
  };
}
export default async function Article({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const a = articles.find((a) => a.id === slug);
  if (!a) notFound();
  const links = relatedLinks[a.id];
  return (
    <>
      <article className="container article-hero">
        <Schema data={{
          "@type":"BlogPosting", headline:a.title, description:a.excerpt,
          inLanguage:"fa-IR", mainEntityOfPage:new URL("/journal/"+a.id,siteUrl).href,
          image:new URL(a.image,siteUrl).href,
          author:{"@type":"Organization",name:"تحریریهٔ جور کن بریم",url:siteUrl+"/about"}
        }} />
        <PageIntro
          title={a.title}
          eyebrow={a.category}
          description={a.excerpt}
          items={[{ label: "مجلهٔ سفر", href: "/journal" }, { label: a.title }]}
        />
        <div className="detail-cover">
          <Image src={a.image} alt={a.title} fill loading="eager" priority sizes="90vw" />
        </div>
        <div className="article-body">
          <div className="article-meta">
            <span>تحریریهٔ جور کن بریم</span>
            <span>
              <Clock3 size={14} /> {fa(a.read_time)} دقیقه مطالعه
            </span>
          </div>
          {a.content.length > 1 && <nav className="read-guide" aria-label="فهرست مقاله">
            <strong>در این راهنما</strong>
            {a.content.map((part,i)=><a href={`#part-${i+1}`} key={i}>{part.heading}</a>)}
          </nav>}
          {a.content.map((p,i) => (
            <section key={p.heading} id={`part-${i+1}`} tabIndex={-1}>
              <h2>{p.heading}</h2>
              <p>{p.text}</p>
            </section>
          ))}
          {links ? (
            <section>
              <h2>مقصدها و سفرهای مرتبط</h2>
              <ul className="more-trips">
                {links.map(({ title, href }) => (
                  <li key={href}><Link className="text-link" href={href}>{title}</Link></li>
                ))}
              </ul>
            </section>
          ) : (
            <Link href="/tours" className="text-link" style={{ marginTop: 35 }}>
              دیدن فهرست سفرها <ArrowLeft size={16} />
            </Link>
          )}
        </div>
      </article>
      <ConsultationBanner />
    </>
  );
}
