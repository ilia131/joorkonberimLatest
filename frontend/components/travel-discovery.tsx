"use client";
import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, MapPin, Compass, Headphones, UsersRound, WalletCards } from "lucide-react";
import { destinations } from "@/lib/data";

export function TravelDiscovery() {
  const rail = useRef<HTMLDivElement>(null);
  return <>
    <section className="travel-benefits" aria-label="همراه شما در سفر">
      <div className="container benefits-inner">
        {[
          {icon:Compass,title:"ایران، با نگاه محلی",text:"از مسیرهای آشنا تا گوشه‌های کمتر دیده‌شده"},
          {icon:UsersRound,title:"همسفرِ خانواده و دوستان",text:"برنامه‌های گروهی با حال‌وهوای شما"},
          {icon:WalletCards,title:"انتخاب با خیال راحت",text:"خدمات و شرایط روشن، پیش از رزرو"},
          {icon:Headphones,title:"از اولین سؤال تا سفر",text:"مشاوره شنبه تا پنجشنبه، ۹ تا ۱۶"},
        ].map(({icon:Icon,title,text})=><div key={title}><Icon/><span><strong>{title}</strong><small>{text}</small></span></div>)}
      </div>
    </section>
    <section className="discovery-section">
      <div className="container discovery-inner">
        <div className="discovery-copy"><span className="eyebrow">هر بار، یک ایرانِ تازه</span><h2>پنجره رو باز کن،<br/>سفر شروع شده.</h2><p>کوچه‌های آفتابی، جنگل‌های مه‌آلود، جزیره‌های رنگی؛ از اینجا، راهِ حال خوبت رو پیدا کن.</p><Link href="/destinations" className="button light">همهٔ مقصدهای ایران <ArrowLeft size={17}/></Link><div className="discovery-controls"><button aria-label="مقصدهای قبلی" onClick={()=>rail.current?.scrollBy({left:340,behavior:"smooth"})}><ArrowRight size={18}/></button><button aria-label="مقصدهای بعدی" onClick={()=>rail.current?.scrollBy({left:-340,behavior:"smooth"})}><ArrowLeft size={18}/></button></div></div>
        <div className="discovery-rail" ref={rail} tabIndex={0} aria-label="مقصدهای ایران؛ برای دیدن بیشتر ورق بزنید">
          {destinations.slice(0,8).map(d=><Link href={`/destinations/${d.id}`} className="discovery-card" key={d.id}><Image src={d.image} alt={d.name} fill sizes="(max-width:760px) 76vw, 310px"/><span className="discovery-label"><MapPin size={15}/>{d.name}</span><span className="discovery-bottom"><strong>{d.tagline}</strong><span>کشف مقصد <ArrowLeft size={15}/></span></span></Link>)}
        </div>
      </div>
    </section>
    <section className="season-ribbon container"><Image src="/images/hormuz.webp" alt="خاک‌های رنگی جزیره هرمز" fill sizes="90vw"/><div><span>رنگِ تازهٔ سفر</span><h2>این بار، جنوب رو جور کنیم؟</h2><p>قشم، هرمز و کیش؛ از ساحل تا هزار رنگ جزیره</p></div><Link href="/tours?destination=qeshm" className="button light">سفرهای جنوب <ArrowLeft size={18}/></Link></section>
  </>;
}
