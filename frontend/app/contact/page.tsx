import { publicPageMetadata, shareMetadata } from "@/lib/seo";
import Image from "next/image";
import { PageIntro } from "@/components/page-intro";
import { ContactForm, ContactDetails } from "@/components/contact-form";
export const metadata = { ...publicPageMetadata("/contact"),
  ...shareMetadata("/contact", "مشاورهٔ رایگان و تماس با ما", "برای مشاوره رایگان سفر، مقصد، تاریخ و بودجه‌تان را در فرم بنویسید یا در واتساپ با جور کن بریم گفت‌وگو کنید. ثبت درخواست تعهدی برای خرید ندارد."),
  description: "برای مشاوره رایگان سفر، مقصد، تاریخ و بودجه‌تان را در فرم بنویسید یا در واتساپ با جور کن بریم گفت‌وگو کنید. ثبت درخواست تعهدی برای خرید ندارد.",
  title: "مشاورهٔ رایگان و تماس با ما" };
export default function Contact() {
  return (
    <div className="container">
      <PageIntro
        eyebrow="سفر از همین گفت‌وگو شروع می‌شه"
        title="یه سفر توی فکرته؟"
        description="از سلیقه، بودجه و همراهانت بگو؛ برای پیدا کردن مسیر مناسب کنارت هستیم."
      />
      <div className="form-layout">
        <div className="form-aside">
          <h2>برای شنیدن، وقت داریم.</h2>
          <p>
            چه اولین سفر گروهی‌ات باشد، چه دنبال یک تجربهٔ تازه باشی، سؤال‌هایت
            را با ما در میان بگذار. مشاوره رایگان است و ثبت فرم، تعهدی برای خرید
            ایجاد نمی‌کند.
          </p>
          <ContactDetails />
          <div className="form-image">
            <Image
              src="/images/road.webp"
              alt="جادهٔ چالوس در میان کوه و جنگل"
              fill
              sizes="(max-width:760px) 90vw, 45vw"
            />
          </div>
        </div>
        <ContactForm />
      </div>
    </div>
  );
}
