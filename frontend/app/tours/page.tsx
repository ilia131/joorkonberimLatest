import { publicPageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { PageIntro } from "@/components/page-intro";
import { TourBrowser } from "@/components/tour-browser";
const toursDescription =
  "تورهای یک‌روزه و چندروزهٔ ایران را بر اساس مقصد و تاریخ پیدا کنید. قیمت هر نفر، خدمات و شرایط رزرو را در صفحهٔ هر تور ببینید.";

export const metadata = {
  ...publicPageMetadata("/tours"),
  title: "تورهای داخلی ایران | تاریخ حرکت، قیمت و رزرو",
  description: toursDescription,
};
export default function Tours() {
  return (
    <div className="container">
      <PageIntro
        title="تورهای داخلی ایران"
        description={toursDescription}
      />
      <Suspense
        fallback={<div className="loading-state">در حال پیدا کردن سفرها…</div>}
      >
        <TourBrowser />
      </Suspense>
    </div>
  );
}
