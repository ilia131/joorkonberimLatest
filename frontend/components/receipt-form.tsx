"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/data";

export type Reservation = {
  id: number; reservation_code: string; tour_title: string; tour_slug: string; total_price: number; subtotal: number | null; discount_amount: number; discount_code: string;
  reservation_status: string; payment_id: number | null; expires_at: string;
  passengers: { first_name: string; last_name: string; national_id: string; birth_date: string; passenger_type: string }[];
};
export type Payment = {
  id: number; reservation: number; amount: number; receipt_url: string | null; tracking_code: string;
  admin_note: string; payment_status: string; reservation_code: string;
};
export type Bank = {card_number: string; account_holder: string; bank_name: string; description: string};
export const reservationLabels: Record<string, string> = {
  PENDING_PAYMENT: "در انتظار پرداخت", PENDING_REVIEW: "در انتظار بررسی", CONFIRMED: "قطعی",
  PAYMENT_REJECTED: "پرداخت ردشده", CANCELLED: "لغوشده", COMPLETED: "تکمیل‌شده", EXPIRED: "منقضی",
  PENDING: "در انتظار بررسی", APPROVED: "تأییدشده", REJECTED: "ردشده",
};

export function ReceiptForm({reservation, bank, onSent}: {reservation: Reservation; bank?: Bank; onSent?: () => void}) {
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("reservation", String(reservation.id));
    setBusy(true);
    setError("");
    try {
      await api(reservation.payment_id ? `/v1/payments/${reservation.payment_id}/resubmit-receipt/` : "/v1/payments/submit-receipt/", form);
      setMessage(reservation.total_price ? "رسید شما برای بررسی ارسال شد" : "درخواست شما برای بررسی ارسال شد");
      onSent?.();
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  if (message) return <p role="status">{message}</p>;
  if (!reservation.total_price) return <form onSubmit={send}>
    <p>مبلغ قابل پرداخت صفر تومان است. درخواست برای تأیید مدیر ثبت می‌شود.</p>
    <p>کد رزرو <bdi>{reservation.reservation_code}</bdi></p>
    {error && <p role="alert">{error}</p>}
    <button className="button" disabled={busy}>ثبت درخواست بدون واریز</button>
  </form>;
  if (!bank) return null;
  return <div>
    <p>{reservation.tour_title}</p>
    {reservation.discount_code && <p>مبلغ اصلی {money(reservation.subtotal ?? reservation.total_price)} تومان · تخفیف {money(reservation.discount_amount)} تومان</p>}
    <p>مبلغ قابل پرداخت {money(reservation.total_price)} تومان</p>
    <p>کد رزرو <bdi>{reservation.reservation_code}</bdi></p>
    <p>{bank.bank_name} · {bank.account_holder}</p>
    <p><bdi>{bank.card_number}</bdi>{" "}
      <button className="button" type="button" onClick={async () => {
        setError("");
        try {
          await navigator.clipboard.writeText(bank.card_number);
          setCopied(true);
        } catch {
          setCopied(false);
          setError("کپی شماره کارت انجام نشد. لطفاً شماره را دستی کپی کنید.");
        }
      }}>کپی شماره کارت</button>
    </p>
    {copied && <p role="status">شماره کارت کپی شد.</p>}
    <p>کاربر گرامی، لطفاً مبلغ تور را به شماره کارت بالا واریز فرمایید. پس از انجام پرداخت و تأیید آن، رزرو تور شما نهایی خواهد شد. از اعتماد و همراهی شما سپاسگزاریم.</p>
    {bank.description && <p>{bank.description}</p>}
    <form onSubmit={send}>
      <div className="field"><label>رسید پرداخت<input name="receipt_image" type="file" accept=".jpg,.jpeg,.png,.pdf" required /></label></div>
      <div className="field"><label>شماره پیگیری بانکی<input name="tracking_code" maxLength={64} required /></label></div>
      <div className="field"><label>چهار رقم آخر کارت مبدأ<input name="payer_card_number" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} /></label></div>
      {error && <p role="alert">{error}</p>}
      <button className="button" disabled={busy}>{busy ? "در حال ارسال…" : "ارسال رسید"}</button>
    </form>
  </div>;
}
