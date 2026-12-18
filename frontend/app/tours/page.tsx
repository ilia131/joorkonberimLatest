import { publicPageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { PageIntro } from "@/components/page-intro";
import { TourBrowser } from "@/components/tour-browser";
export const metadata = { ...publicPageMetadata("/tours"), title: "سفرهای داخلی ایران" };
export default function Tours() {
  return (
    <div className="container">
      <PageIntro
        eyebrow="هر سفر، یک قصهٔ تازه"
        title="یه جایی هست، برای حالِ تو."
        description="از سفرهای کوتاه آخر هفته تا تعطیلات نوروز؛ سبک سفرت رو انتخاب کن و راه بیفت."
      />
      <Suspense
        fallback={<div className="loading-state">در حال پیدا کردن سفرها…</div>}
      >
        <TourBrowser />
      </Suspense>
    </div>
  );
}
