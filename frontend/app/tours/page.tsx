import { publicPageMetadata, shareMetadata } from "@/lib/seo";
import Link from "next/link";
import { Suspense } from "react";
import { PageIntro } from "@/components/page-intro";
import { TourBrowser } from "@/components/tour-browser";
const toursDescription =
  "تورهای یک‌روزه و چندروزهٔ ایران را بر اساس مقصد و تاریخ پیدا کنید. قیمت هر نفر، خدمات و شرایط رزرو را در صفحهٔ هر تور ببینید.";

export const metadata = {
  ...publicPageMetadata("/tours"),
  ...shareMetadata("/tours", "تورهای داخلی ایران | تاریخ حرکت، قیمت و رزرو", toursDescription),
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
      <section className="tour-help" aria-labelledby="tour-help-title">
        <h2 id="tour-help-title">راهنمای انتخاب و رزرو تور داخلی</h2>
        <details><summary>برای مقایسه قیمت تورها چه هزینه‌هایی را حساب کنم؟</summary>
          <p>قیمت هر نفر را در تعداد همسفران ضرب کنید. سپس بخش «هزینه‌های جداگانه» هر تور را بخوانید. مثلاً اگر ورودی جاذبه‌ها یا یک وعده غذا با مسافر است، آن را هم به بودجه سفر اضافه کنید.</p>
        </details>
        <details><summary>تاریخ پیشنهادی و هزینه نمونه یعنی چه؟</summary>
          <p>این اطلاعات برای برآورد اولیه سفر است. پیش از پرداخت، تاریخ حرکت، ظرفیت و مبلغ نهایی را با <Link href="/contact">مشاور سفر</Link> بررسی کنید.</p>
        </details>
        <details><summary>اگر مقصد یا تاریخ دلخواهم در فهرست نبود چه کار کنم؟</summary>
          <p>در <Link href="/group-request">فرم پیشنهاد سفر</Link> مقصد، بازه زمانی و تعداد همسفران را بنویسید تا امکان برگزاری سفر بررسی شود.</p>
        </details>
      </section>
    </div>
  );
}
