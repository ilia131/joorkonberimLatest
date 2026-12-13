"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { APIError, api } from "@/lib/api";
import { reservationError } from "@/lib/reservation-error";
import { en, fa, money, type Tour } from "@/lib/data";
import { ReceiptForm, type Reservation, type Bank } from "./receipt-form";

export function BookingForm({ tour, departed }: { tour: Tour; departed: boolean }) {
  const [me, setMe] = useState<{phone_number: string} | null>();
  const [count, setCount] = useState(1);
  const [reservation, setReservation] = useState<Reservation>();
  const [bank, setBank] = useState<Bank>();
  const [errors, setErrors] = useState<string[]>([]);
  const submitting = useRef(false);
  const attempt = useRef<{body: string; id: string}>(undefined);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => { api<{phone_number: string}>("/v1/auth/me/").then(setMe).catch((err: APIError) => {
    if (err.status === 401) setMe(null);
    else setErrors(reservationError(err));
  }); }, []);
  async function reserve(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    const data = new FormData(event.currentTarget);
    const passengers = Array.from({ length: count }, (_, i) => ({
      first_name: data.get(`first_name-${i}`), last_name: data.get(`last_name-${i}`),
      national_id: en(String(data.get(`national_id-${i}`))), birth_date: data.get(`birth_date-${i}`),
      passenger_type: data.get(`passenger_type-${i}`),
    }));
    setBusy(true);
    setErrors([]);
    try {
      const body = {tour: tour.id, contact_phone: data.get("phone"), passengers, discount_code: data.get("discount_code")};
      const fingerprint = JSON.stringify(body);
      if (attempt.current?.body !== fingerprint) attempt.current = {body: fingerprint, id: crypto.randomUUID()};
      const booking = await api<Reservation>("/v1/reservations/", {...body, request_id: attempt.current.id});
      if (!booking?.reservation_code) throw new Error("Missing reservation response");
      setReservation(booking);
      if (booking.total_price) {
        try {
          setBank(await api<Bank>("/v1/payments/bank-info/"));
        } catch {
          setErrors(["رزرو ثبت شد، اما اطلاعات کارت در دسترس نیست. لطفاً از حساب کاربری پیگیری کنید."]);
        }
      }
    } catch (err) { setErrors(reservationError(err)); } finally { submitting.current = false; setBusy(false); }
  }
  return <aside className="booking-panel" id="booking" tabIndex={-1} aria-labelledby="booking-title">
    <h2 id="booking-title">{departed || !tour.capacity ? "وضعیت سفر" : "ثبت مشخصات و پرداخت سفر"}</h2>
    {tour.sample && !departed && !!tour.capacity && !reservation && !saved &&
      <p className="sample-guidance">هزینه و تاریخ این برنامه پیشنهادی است. پیش از پرداخت، <Link href="/contact">جزئیات را با مشاور تأیید کنید</Link>.</p>}
    {!!errors.length && <div role="alert">{errors.map((message, index) => <p key={index}>{message}</p>)}</div>}
    {saved ? <p role="status">{reservation?.total_price ? "رسید شما برای بررسی ارسال شد." : "درخواست شما برای بررسی ارسال شد."} <Link href="/account">مشاهده وضعیت رزرو</Link></p>
      : reservation ? (bank || !reservation.total_price ? <ReceiptForm reservation={reservation} bank={bank} onSent={() => setSaved(true)} /> : <p>کد رزرو <bdi>{reservation.reservation_code}</bdi>{" "}<Link href="/account">پیگیری رزرو در حساب کاربری</Link></p>)
      : departed ? <p>تاریخ حرکت این سفر گذشته است. <Link href="/tours">سفر دیگری پیدا کنید</Link>.</p>
      : !tour.capacity ? <p>ظرفیت سفر تکمیل شده است.</p>
      : me === undefined ? <p>در حال بررسی حساب…</p>
      : !me ? <Link className="button" href={`/account?next=${encodeURIComponent(`/tours/${tour.id}#booking`)}`}>ورود یا ثبت‌نام برای رزرو</Link>
      : <form onSubmit={reserve} onInvalidCapture={(event) => {
        const input = event.target as HTMLInputElement;
        const label = input.labels?.[0]?.textContent || "اطلاعات لازم";
        setErrors([`${label} — ${input.validity.valueMissing ? "لطفاً این فیلد را تکمیل کنید." : "لطفاً مقدار معتبر وارد کنید."}`]);
      }}>
        <div className="field"><label>شماره موبایل تماس<input name="phone" type="tel" defaultValue={me.phone_number} required /></label></div>
        <div className="field"><label>تعداد مسافران<select value={count} onChange={(event) => setCount(Number(event.target.value))}>
          {Array.from({ length: Math.min(100, tour.capacity) }, (_, i) => <option key={i} value={i + 1}>{fa(i + 1)} نفر — {money(tour.price * (i + 1))} تومان</option>)}
        </select></label></div>
        {Array.from({ length: count }, (_, i) => <fieldset key={i}>
          <legend>مسافر {fa(i + 1)}</legend>
          <div className="field"><label>نام<input name={`first_name-${i}`} maxLength={150} required /></label></div>
          <div className="field"><label>نام خانوادگی<input name={`last_name-${i}`} maxLength={150} required /></label></div>
          <div className="field"><label>کد ملی<input name={`national_id-${i}`} inputMode="numeric" minLength={10} maxLength={10} required /></label></div>
          <div className="field"><label>تاریخ تولد میلادی<input name={`birth_date-${i}`} type="date" required /></label></div>
          <div className="field"><label>نوع مسافر<select name={`passenger_type-${i}`}>
            <option value="adult">بزرگسال</option><option value="child">کودک</option><option value="infant">نوزاد</option>
          </select></label></div>
        </fieldset>)}
        <div className="field"><label>کد تخفیف (اختیاری)<input name="discount_code" maxLength={32} /></label></div>
        <label className="form-consent"><input type="checkbox" required />با ثبت مشخصات برای هماهنگی سفر و شرایط حریم خصوصی موافقم.</label>
        <button className="button" disabled={busy}>{busy ? "در حال ثبت…" : "تأیید و ادامه به پرداخت"}</button>
      </form>}
  </aside>;
}
