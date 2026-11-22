"use client";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Phone,
  MapPin,
  Mail,
  Clock3,
} from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Settings } from "./shell";
import { WhatsAppIcon, whatsappHref } from "./whatsapp";
import { fa } from "@/lib/data";
export function ContactDetails() {
  const [s, setS] = useState<Settings>();
  useEffect(() => {
    api<Settings>("/settings")
      .then(setS)
      .catch(() => {});
  }, []);
  return (
    <div className="contact-details">
      {s?.phone && (
        <a href={`tel:${s.phone}`}>
          <Phone />
          <span>
            <small>تلفن دفتر</small>
            <bdi>{fa(s.phone)}</bdi>
          </span>
        </a>
      )}
      {s?.mobile && <a href={`tel:${s.mobile}`}><Phone/><span><small>موبایل مشاورهٔ سفر</small><bdi>{fa(s.mobile)}</bdi></span></a>}
      {s?.whatsapp && <a className="contact-whatsapp" href={whatsappHref(s.whatsapp)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={28}/><span><small>پیام مستقیم در واتساپ</small><bdi>{fa(s.mobile)}</bdi><span className="whatsapp-cta">شروع گفت‌وگو با مشاور ←</span></span></a>}
      {s?.email && (
        <a href={`mailto:${s.email}`}>
          <Mail />
          <span>
            <small>برای ما بنویسید</small>
            {s.email}
          </span>
        </a>
      )}
      {s?.address && (
        <div>
          <MapPin />
          <span>
            <small>نشانی دفتر</small>
            {s.address}
          </span>
        </div>
      )}
      <div>
        <Clock3 />
        <span>
          <small>زمان پاسخ‌گویی</small>
          {s?.office_hours || "شنبه تا پنجشنبه، ۹ صبح تا ۴ بعدازظهر"}
        </span>
      </div>
      {!s?.phone && (
        <p style={{ fontSize: 11 }}>
          فعلاً از فرم کنار صفحه پیام بگذارید. اطلاعات تماس به‌زودی تکمیل
          می‌شود.
        </p>
      )}
    </div>
  );
}
export function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const [whatsappUrl, setWhatsappUrl] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const r = await api<{ reference: string; whatsapp_url: string }>("/consultations", {
        name: fd.get("name"),
        phone: fd.get("phone"),
        message: fd.get("message"),
      });
      setReference(r.reference);
      setWhatsappUrl(r.whatsapp_url);
      if (r.whatsapp_url?.startsWith("https://wa.me/")) window.location.assign(r.whatsapp_url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="form-box">
      <h2>از سفرِ تو بشنویم.</h2>
      <p>درخواستت ثبت می‌شود و متن آماده در چت واتساپ مشاور باز می‌شود.</p>
      {reference ? (
        <div className="status-message" role="status">
          <CheckCircle2 size={25} />
          <strong>درخواستت در سایت ثبت شد.</strong>
          <p>
            کد پیگیری: <bdi>{reference}</bdi>
          </p>
          <p>برای ارسال به مشاور، دکمهٔ ارسال را در واتساپ بزن.</p>
          {whatsappUrl && <a href={whatsappUrl} className="button whatsapp-submit"><WhatsAppIcon size={20}/>ادامه و ارسال در واتساپ</a>}
          <button className="filter-reset" onClick={() => setReference("")}>
            ارسال پیام تازه
          </button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="contact-name">نام و نام خانوادگی</label>
            <input
              id="contact-name"
              name="name"
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
              placeholder="دوست داریم به اسمت صدات کنیم"
            />
          </div>
          <div className="field">
            <label htmlFor="contact-phone">شمارهٔ موبایل</label>
            <input
              id="contact-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              required
              maxLength={15}
              autoComplete="tel"
              placeholder="۰۹۱۲۱۲۳۴۵۶۷"
            />
          </div>
          <div className="field">
            <label htmlFor="contact-message">از چه سفری حرف بزنیم؟</label>
            <textarea
              id="contact-message"
              name="message"
              maxLength={2000}
              placeholder="مقصد، تاریخ، تعداد نفرات یا هر سؤالی که داری…"
            />
          </div>
          <label className="form-consent">
            <input required type="checkbox" />
            <span>
              با <Link href="/policies">شرایط حریم خصوصی</Link> و انتقال نام، شماره و متن درخواست به چت واتساپ مشاور موافقم.
            </span>
          </label>
          {error && (
            <div className="status-message error" role="alert">
              {error}
            </div>
          )}
          <button className="button" disabled={busy}>
            {busy ? "در حال فرستادن…" : "ثبت درخواست و ادامه در واتساپ"}
            <ArrowLeft size={17} />
          </button>
        </form>
      )}
    </div>
  );
}
