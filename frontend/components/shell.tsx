"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  ArrowUpLeft,
  Headphones,
  UserRound,
  Camera,
  Mail,
  Phone,
  MapPin,
  Compass,
  ArrowUp,
  Heart,
} from "lucide-react";
import { Brand } from "./brand";
import { api } from "@/lib/api";
import { WhatsAppIcon, whatsappHref } from "./whatsapp";
import { fa } from "@/lib/data";
export type Settings = {
  phone: string;
  mobile: string;
  whatsapp: string;
  email: string;
  address: string;
  office_hours: string;
  instagram: string;
};
export function Header() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  const links = [
    ["/", "خانه"],
    ["/tours", "سفرها"],
    ["/destinations", "ایرانِ دیدنی"],
    ["/services", "خدمات سفر"],
    ["/journal", "مجلهٔ سفر"],
    ["/about", "داستان ما"],
  ];
  return (
    <header className="header">
      <div className="nav-wrap">
        <Brand />
        <nav
          aria-label="ناوبری اصلی"
          className={open ? "nav-links is-open" : "nav-links"}
        >
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className={
                path === href || (href !== "/" && path.startsWith(href))
                  ? "active"
                  : ""
              }
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="nav-actions">
          <Link href="/contact" className="consult-nav">
            <Headphones size={17} />
            <span>مشاورهٔ سفر</span>
          </Link>
          <Link
            href="/account"
            className="account-link"
            aria-label="حساب کاربری"
          >
            <UserRound size={20} />
          </Link>
          <button
            className="menu-toggle icon-button"
            onClick={() => setOpen(!open)}
            aria-label={open ? "بستن منو" : "باز کردن منو"}
            aria-expanded={open}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
export function Footer() {
  const [settings, setSettings] = useState<Settings>();
  useEffect(() => {
    api<Settings>("/settings")
      .then(setSettings)
      .catch(() => {});
  }, []);
  return (
    <>
      <footer className="footer"><div className="footer-landscape" role="img" aria-label="جنگل‌های سرسبز ایران"/>
        <div className="footer-top container">
          <div className="footer-intro">
            <Brand />
            <p>
              از آن سفرهایی که مدت‌ها حرفش را می‌زنیم.
              <br />
              همسفر شو؛ باقی‌اش را با هم جور می‌کنیم.
            </p>
            <div className="socials">
              {settings?.instagram && (
                <a href={settings.instagram} aria-label="اینستاگرام">
                  <Camera size={18} />
                </a>
              )}
              <Link href="/contact" aria-label="ارتباط با ما">
                <Mail size={18} />
              </Link>
              <Link href="/destinations" aria-label="کشف مقصدها">
                <Compass size={18} />
              </Link>
            </div>
          </div>
          <div>
            <h3>راه‌های رفتن</h3>
            <Link href="/tours">همهٔ سفرها</Link>
            <Link href="/tours?category=nowruz">نوروز ۱۴۰۶</Link>
            <Link href="/tours?category=free">پیاده‌روی‌های رایگان</Link>
            <Link href="/group-request">سفر به پیشنهاد شما</Link>
          </div>
          <div>
            <h3>پیش از سفر</h3>
            <Link href="/services">خدمات و سفر اقساطی</Link>
            <Link href="/journal">راهنمای سفر</Link>
            <Link href="/policies">شرایط و حریم خصوصی</Link>
            <Link href="/about">دربارهٔ جور کن بریم</Link>
          </div>
          <div>
            <h3>برای حرف زدن وقت داریم</h3>
            {settings?.phone ? (
              <a href={`tel:${settings.phone}`} dir="ltr">
                <Phone size={15} />
                <span>{fa(settings.phone)}</span>
              </a>
            ) : (
              <Link href="/contact">
                <Headphones size={16} />
                درخواست مشاورهٔ رایگان
              </Link>
            )}
            {settings?.mobile && <a href={`tel:${settings.mobile}`} dir="ltr"><Phone size={15}/><span>{fa(settings.mobile)}</span></a>}
            {settings?.whatsapp && <a className="footer-whatsapp" href={whatsappHref(settings.whatsapp)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={18}/>گفت‌وگو در واتساپ</a>}
            <a href="https://wa.me/989381379746" target="_blank" rel="noopener noreferrer">واتساپ پشتیبان دوم: ۰۹۳۸۱۳۷۹۷۴۶</a><span className="footer-note">
              {settings?.office_hours || "شنبه تا پنجشنبه، ۹ صبح تا ۴ بعدازظهر"}
            </span>
            {settings?.address && (
              <span>
                <MapPin size={15} />
                {settings.address}
              </span>
            )}
            <Link href="/contact" className="text-link">
              از سفر دلخواهت بگو <ArrowUpLeft size={15} />
            </Link>
          </div>
        </div>
        <div className="footer-bottom container">
          <span>
            ©{" "}
            {new Intl.DateTimeFormat("fa-IR", { year: "numeric" }).format(
              new Date(),
            )}{" "}
            جور کن بریم؛ با احترام به ایران و طبیعتش.
          </span>
          <span>
            ساخته‌شده برای سفرهای خوب <Heart size={13} />
          </span>
          <a href="#top" aria-label="بازگشت به بالای صفحه">
            <ArrowUp size={16} />
          </a>
        </div>
      </footer>
      {settings?.whatsapp ? <a href={whatsappHref(settings.whatsapp)} className="floating-contact floating-whatsapp" target="_blank" rel="noopener noreferrer" aria-label={`گفت‌وگو در واتساپ با ${fa(settings.mobile || settings.whatsapp)}`} title={`واتساپ: ${settings.mobile}`}><WhatsAppIcon size={25}/><span>گفت‌وگو در واتساپ</span></a> : <Link href="/contact" className="floating-contact" aria-label="گفت‌وگو با مشاور سفر"><Headphones size={22}/><span>همراهت هستیم</span></Link>}
    </>
  );
}
