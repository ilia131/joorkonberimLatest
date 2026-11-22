"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, LogOut, ShieldCheck } from "lucide-react";
import { api, APIError, type Page } from "@/lib/api";
import { money, type Tour } from "@/lib/data";
import { Brand } from "./brand";
import { ReceiptForm, reservationLabels, type Bank, type Reservation, type Payment } from "./receipt-form";

type User = { id: number; first_name: string; last_name: string; phone_number: string; email: string; is_staff: boolean };
type LegacyBooking = {id: string; tour: string; date: string; amount: number; travelers: number; status: string};
type Favorite = {id: number; tour: string; title: string};
type Notification = {id: number; title: string; message: string; is_read: boolean};
type Change = {id: number; status: string; requested_start_date: string; admin_note: string};

export function Account() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"register" | "login">("register");
  const [user, setUser] = useState<User>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState("");
  const [reservations, setReservations] = useState<Page<Reservation>>();
  const [page, setPage] = useState(1);
  const [legacyBookings, setLegacyBookings] = useState<Page<LegacyBooking>>();
  const [legacyPage, setLegacyPage] = useState(1);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [payment, setPayment] = useState<Payment>();
  const [active, setActive] = useState<Reservation>();
  const [bank, setBank] = useState<Bank>();
  const [options, setOptions] = useState<Tour[]>([]);
  const [changes, setChanges] = useState<Change[]>([]);

  useEffect(() => {
    api<User>("/v1/auth/me/").then(setUser).catch((err: APIError) => {
      if (err.status !== 401) setError(err.message);
    }).finally(() => setLoading(false));
  }, []);

  async function load(pageNumber: number) {
    const [bookings, saved, alerts] = await Promise.all([
      api<Page<Reservation>>(`/v1/dashboard/reservations/?page=${pageNumber}`),
      api<Page<Favorite>>("/v1/dashboard/favorites/"),
      api<Page<Notification>>("/v1/dashboard/notifications/"),
    ]);
    setReservations(bookings);
    setFavorites(saved.results);
    setNotifications(alerts.results);
  }
  useEffect(() => {
    if (user) load(page).catch((err: Error) => setError(err.message));
  }, [user, page]);

  useEffect(() => {
    if (!user) return;
    api<Page<LegacyBooking>>(`/v1/dashboard/legacy-bookings/?page=${legacyPage}`)
      .then(setLegacyBookings).catch((err: Error) => setError(err.message));
  }, [user, legacyPage]);

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try { await operation(); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    await run(async () => {
      const result = await api<User & {recovery_key?: string}>(`/v1/auth/${mode}/`, values);
      setUser(result);
      if (result.recovery_key) { setRecoveryKey(result.recovery_key); return; }
      continueToNext();
    });
  }

  function continueToNext() {
      const next = params.get("next");
      if (next?.startsWith("/") && !next.startsWith("//") && !next.includes("\\") && !/[\x00-\x1f]/.test(next)) router.push(next);
  }

  function inspect(reservation: Reservation) {
    setActive(reservation);
    setPayment(undefined);
    setBank(undefined);
    setChanges([]);
    setOptions([]);
    void run(async () => {
      if (reservation.payment_id) setPayment(await api<Payment>(`/v1/payments/${reservation.payment_id}/`));
      if (reservation.total_price && ["PENDING_PAYMENT", "PAYMENT_REJECTED"].includes(reservation.reservation_status)) {
        setBank(await api<Bank>("/v1/payments/bank-info/"));
      }
      if (reservation.reservation_status === "CONFIRMED") {
        const [tours, requests] = await Promise.all([
          api<Tour[]>("/tours"), api<Page<Change>>(`/v1/reservations/${reservation.id}/change-requests/`),
        ]);
        setOptions(tours.filter((tour) => tour.id !== reservation.tour_slug && tour.capacity >= reservation.passengers.length));
        setChanges(requests.results);
      }
    });
  }

  const keyNotice = recoveryKey && <div role="status" className="status-message">
    <strong>کلید بازیابی حساب را در جای امن ذخیره کنید.</strong><p><bdi>{recoveryKey}</bdi></p>
    <button type="button" className="button outline" onClick={() => {setRecoveryKey(""); if (user) continueToNext();}}>کلید را ذخیره کردم</button>
  </div>;

  if (loading) return <div className="loading-state"><span className="load-ring" />در حال آماده‌سازی حساب…</div>;
  if (user) return <section className="account-dashboard container">
    <div className="page-intro"><span className="eyebrow">خوش اومدی، همسفر</span><h1>{user.first_name} {user.last_name}</h1></div>
    <div className="account-heading">
      <h2>سفرهای من</h2>
      {user.is_staff && <Link className="button outline" href="/admin">پنل مدیریت</Link>}
      <button className="button outline" disabled={busy} onClick={() => run(async () => {
        await api("/v1/auth/logout/", {});
        setUser(undefined); setActive(undefined); setPayment(undefined); setRecoveryKey(""); setReservations(undefined); setFavorites([]); setNotifications([]); setPage(1); setLegacyBookings(undefined); setLegacyPage(1);
      })}><LogOut size={18} /> خروج</button>
    </div>
    {error && <p role="alert" className="status-message error">{error}</p>}
    {message && <p role="status" className="status-message">{message}</p>}
    <details className="form-box"><summary>ویرایش پروفایل</summary>
      <form onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (!(data.get("avatar") as File).size) data.delete("avatar");
        void run(async () => {
          setUser(await api<User>("/v1/dashboard/profile/", data, "PATCH"));
          setMessage("پروفایل ذخیره شد.");
        });
      }}>
        <div className="field"><label>نام<input name="first_name" defaultValue={user.first_name} required /></label></div>
        <div className="field"><label>نام خانوادگی<input name="last_name" defaultValue={user.last_name} required /></label></div>
        <div className="field"><label>ایمیل<input type="email" name="email" defaultValue={user.email} /></label></div>
        <div className="field"><label>تصویر حساب<input type="file" name="avatar" accept="image/*" /></label></div>
        <button className="button" disabled={busy}>ذخیره</button>
      </form>
    </details>
    {keyNotice}
    <details className="form-box"><summary>ساخت کلید بازیابی جدید</summary>
      <form onSubmit={(event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        void run(async () => setRecoveryKey((await api<{recovery_key: string}>("/v1/auth/recovery-key/", data)).recovery_key));
      }}>
        <div className="field"><label>رمز فعلی<input name="password" type="password" autoComplete="current-password" required /></label></div>
        <button className="button" disabled={busy}>ساخت کلید جدید</button>
      </form>
    </details>
    <details className="form-box"><summary>تغییر رمز عبور</summary>
      <form onSubmit={(event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        void run(async () => { await api("/v1/auth/change-password/", data); setMessage("رمز عبور تغییر کرد."); });
      }}>
        <div className="field"><label>رمز فعلی<input name="password" type="password" autoComplete="current-password" required /></label></div>
        <div className="field"><label>رمز جدید<input name="new_password" type="password" autoComplete="new-password" minLength={8} required /></label></div>
        <button className="button" disabled={busy}>تغییر رمز</button>
      </form>
    </details>
    {reservations?.results.map((reservation) => <article className="booking-record" key={reservation.id}>
      <div><span className="status-tag">{reservationLabels[reservation.reservation_status]}</span><h3>{reservation.tour_title}</h3>
      <p><bdi>{reservation.reservation_code}</bdi> · {money(reservation.total_price)} تومان</p></div>
      <button className="button outline" disabled={busy} onClick={() => inspect(reservation)}>جزئیات</button>
    </article>)}
    {reservations?.count === 0 && <div className="empty-state"><p>هنوز سفری رزرو نکرده‌اید.</p><Link className="button" href="/tours">مشاهده سفرها</Link></div>}
    {reservations?.previous && <button className="button outline" onClick={() => setPage(page - 1)}>قبلی</button>}
    {reservations?.next && <button className="button outline" onClick={() => setPage(page + 1)}>بعدی</button>}
    {active && <div className="form-box">
      <h2>{active.tour_title}</h2>
      <p>کد رزرو <bdi>{active.reservation_code}</bdi></p>
      <ul>{active.passengers.map((person) => <li key={person.national_id}>{person.first_name} {person.last_name} · {person.national_id} · {person.birth_date}</li>)}</ul>
      {payment && <><p>{reservationLabels[payment.payment_status]} · {payment.tracking_code}</p>
        {payment.admin_note && <p>{payment.admin_note}</p>}
        {payment.receipt_url && <a href={payment.receipt_url} target="_blank" rel="noreferrer">مشاهده رسید</a>}</>}
      {(bank || !active.total_price) && ["PENDING_PAYMENT", "PAYMENT_REJECTED"].includes(active.reservation_status) && new Date(active.expires_at) > new Date() && <ReceiptForm key={active.id} reservation={active} bank={bank}
        onSent={() => { setMessage("رسید شما برای بررسی ارسال شد"); void load(page).catch((err: Error) => setError(err.message)); }} />}
      {changes.map((change) => <p key={change.id}>{change.requested_start_date} · {reservationLabels[change.status]} · {change.admin_note}</p>)}
      {!!options.length && <form onSubmit={(event) => {
        event.preventDefault();
        const new_tour = new FormData(event.currentTarget).get("new_tour");
        void run(async () => {
          const change = await api<Change>(`/v1/reservations/${active.id}/change-date/`, {new_tour});
          setChanges([change, ...changes]);
          setMessage("درخواست تغییر تاریخ ثبت شد.");
        });
      }}>
        <div className="field"><label>سفر جایگزین<select name="new_tour">{options.map((tour) => <option key={tour.id} value={tour.id}>{tour.title} · {tour.date}</option>)}</select></label></div>
        <button className="button" disabled={busy || changes.some((change) => change.status === "PENDING")}>درخواست تغییر تاریخ</button>
      </form>}
    </div>}
    {!!legacyBookings?.count && <details className="form-box"><summary>درخواست‌های سفر پیش از انتقال سامانه</summary>
      {legacyBookings.results.map((entry) => <p key={entry.id}>
        <bdi>{entry.id}</bdi> · {entry.date} · {money(entry.amount)} تومان · {entry.travelers} مسافر
        {" "}<Link href={`/contact?reference=${encodeURIComponent(entry.id)}`}>پیگیری</Link>
      </p>)}
      {legacyBookings.previous && <button className="text-link" onClick={() => setLegacyPage(legacyPage - 1)}>قبلی</button>}
      {legacyBookings.next && <button className="text-link" onClick={() => setLegacyPage(legacyPage + 1)}>بعدی</button>}
    </details>}
    <details className="form-box"><summary>علاقه‌مندی‌ها</summary>
      {favorites.map((entry) => <p key={entry.id}><Link href={`/tours/${entry.tour}`}>{entry.title}</Link>{" "}
        <button className="text-link" disabled={busy} onClick={() => run(async () => {await api(`/v1/dashboard/favorites/${entry.id}/`, undefined, "DELETE"); await load(page);})}>حذف</button></p>)}
    </details>
    <details className="form-box"><summary>اعلان‌ها</summary>
      {notifications.map((entry) => <article key={entry.id}><h3>{entry.title}</h3><p>{entry.message}</p>
        {!entry.is_read && <button className="text-link" disabled={busy} onClick={() => run(async () => {await api(`/v1/dashboard/notifications/${entry.id}/read/`, {}); await load(page);})}>علامت‌گذاری به‌عنوان خوانده‌شده</button>}</article>)}
    </details>
  </section>;
  if (recovering) return <section className="account-section"><Brand /><div className="form-box">
    <h1>بازیابی رمز عبور</h1>
    {keyNotice}
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {!message && <form onSubmit={(event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(event.currentTarget));
      void run(async () => {
        const result = await api<{recovery_key: string}>("/v1/auth/recover/", values);
        setRecoveryKey(result.recovery_key);
        setMessage("رمز تغییر کرد. با رمز جدید وارد حساب شوید.");
      });
    }}>
      <div className="field"><label>شماره موبایل<input name="phone_number" type="tel" autoComplete="tel" required /></label></div>
      <div className="field"><label>کلید بازیابی<input name="recovery_key" autoComplete="off" required /></label></div>
      <div className="field"><label>رمز جدید<input name="new_password" type="password" minLength={8} autoComplete="new-password" required /></label></div>
      <div className="field"><label>تکرار رمز جدید<input name="password_confirmation" type="password" minLength={8} autoComplete="new-password" required /></label></div>
      <button className="button" disabled={busy}>بازیابی رمز</button>
    </form>}
    <button className="text-link" type="button" onClick={() => {setRecovering(false); setError(""); setMessage("");}}>بازگشت به ورود</button>
  </div></section>;
  return (
    <section className="account-section">
      <Brand />
      <div className="form-box">
        
        <div className="auth-tabs" role="group" aria-label="نوع ورود">
          <button
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={mode === "register" ? "active" : ""}
          >
            ثبت‌نام همسفر جدید
          </button>
          <button
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={mode === "login" ? "active" : ""}
          >
            ورود به حساب
          </button>
        </div>
        <h2>{mode === "register" ? "همسفرِ ما شو." : "دوباره خوش اومدی."}</h2>
        <p>
          {mode === "register"
            ? "یک حساب برای ثبت و پیگیری سفرهای خوب."
            : "شماره موبایل و رمز عبورت رو وارد کن."}
        </p>
        <form onSubmit={submit} key={mode}>
          {mode === "register" && (
            <>
              <div className="form-row">
                <div className="field">
                  <label htmlFor="auth-first">نام</label>
                  <input
                    id="auth-first"
                    name="first_name"
                    required
                    minLength={2}
                    maxLength={60}
                    autoComplete="given-name"
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-last">نام خانوادگی</label>
                  <input
                    id="auth-last"
                    name="last_name"
                    required
                    minLength={2}
                    maxLength={60}
                    autoComplete="family-name"
                  />
                </div>
              </div>
              <div className="field"><label htmlFor="auth-email">ایمیل (اختیاری)</label><input id="auth-email" name="email" type="email" autoComplete="email" /></div>
            </>
          )}
          <div className="field">
            <label htmlFor="auth-phone">شماره موبایل</label>
            <input
              id="auth-phone"
              name="phone_number"
              type="tel"
              required
              maxLength={15}
              autoComplete="tel"
              placeholder="۰۹۱۲۱۲۳۴۵۶۷"
            />
          </div>
          <div className="field">
            <label htmlFor="auth-password">
              رمز عبور {mode === "register" ? "(حداقل ۸ کاراکتر)" : ""}
            </label>
            <input
              id="auth-password"
              name="password"
              type="password"
              minLength={mode === "register" ? 8 : 1}
              maxLength={128}
              required
              autoComplete={
                mode === "register" ? "new-password" : "current-password"
              }
            />
          </div>
          {mode === "register" && <div className="field"><label htmlFor="auth-confirm">تکرار رمز عبور</label><input id="auth-confirm" name="password_confirmation" type="password" minLength={8} maxLength={128} autoComplete="new-password" required/></div>}
          {mode === "login" && <button type="button" className="text-link" onClick={() => {setRecovering(true); setError("");}}>رمز عبورم را فراموش کرده‌ام</button>}
          {mode === "register" && (
            <label className="form-consent">
              <input required type="checkbox" />
              <span>
                با <Link href="/policies">شرایط استفاده و حریم خصوصی</Link>{" "}
                موافقم.
              </span>
            </label>
          )}
          {error && (
            <div className="status-message error" role="alert">
              {error}
            </div>
          )}
          <button className="button" disabled={busy}>
            {busy
              ? "یک لحظه…"
              : mode === "register"
                ? "ساختن حساب کاربری"
                : "ورود به حساب"}
            <ArrowLeft size={17} />
          </button>
          <p className="sample-note">
            <ShieldCheck size={12} /> اطلاعاتت برای هماهنگی و پیگیری سفر نگهداری
            می‌شود.
          </p>
        </form>
      </div>
    </section>
  );
}
