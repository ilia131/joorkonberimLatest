import { publicPageMetadata, shareMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { PageIntro } from "@/components/page-intro";
import { GroupForm } from "@/components/group-form";
export const metadata = { ...publicPageMetadata("/group-request"),
  ...shareMetadata("/group-request", "پیشنهاد تور و تشکیل گروه سفر", "برای جمع خودتان سفر پیشنهاد کنید یا به یک گروه تازه بپیوندید. مقصد، تاریخ و تعداد نفرات را ثبت کنید تا امکان برگزاری سفر بررسی شود."),
  description: "برای جمع خودتان سفر پیشنهاد کنید یا به یک گروه تازه بپیوندید. مقصد، تاریخ و تعداد نفرات را ثبت کنید تا امکان برگزاری سفر بررسی شود.",
  title: "پیشنهاد تور و تشکیل گروه سفر" };
export default function GroupRequest() {
  return (
    <div className="container">
      <PageIntro
        title="تو بگو کجا، ما جور می‌کنیم."
        eyebrow="سفر به پیشنهاد شما"
        description="بعضی سفرها فقط منتظر یک پیشنهادند. جمع خودت رو بیار یا به یک جمع تازه بپیوند."
      />
      <Suspense
        fallback={<div className="loading-state">در حال آماده‌سازی فرم…</div>}
      >
        <GroupForm />
      </Suspense>
    </div>
  );
}
