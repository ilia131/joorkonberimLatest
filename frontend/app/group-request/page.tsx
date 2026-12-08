import { publicPageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { PageIntro } from "@/components/page-intro";
import { GroupForm } from "@/components/group-form";
export const metadata = { ...publicPageMetadata("/group-request"), title: "پیشنهاد تور و تشکیل گروه سفر" };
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
