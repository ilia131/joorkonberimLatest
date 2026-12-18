import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock3, ArrowLeft } from "lucide-react";
import { articles, fa } from "@/lib/data";
import { PageIntro } from "@/components/page-intro";
import { ConsultationBanner } from "@/components/home-sections";
import { publicPageMetadata } from "@/lib/seo";

const relatedLinks: Record<string, { title: string; href: string }[]> = {
  "rudkhan-castle-day-trip": [
    { title: "آشنایی با مقصد گیلان", href: "/destinations/gilan" },
    { title: "دیدن تورهای گیلان", href: "/tours?destination=gilan" },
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
        <PageIntro
          title={a.title}
          eyebrow={a.category}
          description={a.excerpt}
          items={[{ label: "مجلهٔ سفر", href: "/journal" }, { label: a.title }]}
        />
        <div className="detail-cover">
          <Image src={a.image} alt={a.title} fill priority sizes="90vw" />
        </div>
        <div className="article-body">
          <div className="article-meta">
            <span>تحریریهٔ جور کن بریم</span>
            <span>
              <Clock3 size={14} /> {fa(a.read_time)} دقیقه مطالعه
            </span>
          </div>
          {a.content.map((p) => (
            <section key={p.heading}>
              <h2>{p.heading}</h2>
              <p>{p.text}</p>
            </section>
          ))}
          {links ? (
            <section>
              <h2>مقصدها و سفرهای مرتبط</h2>
              <ul>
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
