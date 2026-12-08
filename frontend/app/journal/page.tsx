import Image from "next/image";
import Link from "next/link";
import { ArrowUpLeft } from "lucide-react";
import { articles, fa } from "@/lib/data";
import { PageIntro } from "@/components/page-intro";
import { publicPageMetadata } from "@/lib/seo";

export const metadata = {
  title: "مجلهٔ سفر و ایران‌گردی",
  description: "راهنمای مقصدهای ایران، چک‌لیست سفرهای یک‌روزه و نکته‌های انتخاب تور گروهی.",
  ...publicPageMetadata("/journal"),
};
export default function Journal() {
  return (
    <div className="container">
      <PageIntro
        eyebrow="چند صفحه تا سفر بعدی"
        title="قصه‌ها رو بردار، راه بیفت."
        description="راهنمای مقصدها، نکته‌های کاربردی و چیزهای کوچکی که سفر را بهتر می‌کنند."
      />
      <div className="article-list">
        {articles.map((a) => (
          <Link href={`/journal/${a.id}`} key={a.id} className="journal-item">
            <div className="journal-photo">
              <Image
                src={a.image}
                alt={a.title}
                fill
                sizes="(max-width:760px) 45vw, 30vw"
              />
            </div>
            <div className="journal-meta">
              <span>{a.category}</span>
              <span>{fa(a.read_time)} دقیقه مطالعه</span>
            </div>
            <h3>
              {a.title}
              <ArrowUpLeft size={18} />
            </h3>
            <p>{a.excerpt}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
