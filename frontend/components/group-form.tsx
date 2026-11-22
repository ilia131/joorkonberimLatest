"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, UsersRound } from "lucide-react";
import { api } from "@/lib/api";
import { DateField } from "./date-field";
import { destinations, fa, dateLabel } from "@/lib/data";
type Summary = {
  destination: string;
  date: string;
  threshold: number;
  interested: number;
};
export function GroupForm() {
  const params = useSearchParams();
  const [destination, setDestination] = useState(
    params.get("destination") || "",
  );
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    reference: string;
    interested: number;
    threshold: number;
    ready: boolean;
  }>();
  const [summary, setSummary] = useState<Summary[]>([]);
  const refresh = () =>
    api<Summary[]>("/group-requests/summary")
      .then(setSummary)
      .catch(() => {});
  useEffect(() => {
    refresh();
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!date) {
      setError("تاریخ پیشنهادی سفر را از تقویم شمسی انتخاب کن.");
      return;
    }
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      setResult(
        await api("/group-requests", {
          name: fd.get("name"),
          phone: fd.get("phone"),
          destination,
          date,
          travelers: Number(fd.get("travelers")),
          threshold: Number(fd.get("threshold")),
          message: fd.get("message"),
        }),
      );
      refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="form-layout">
      <div className="form-aside">
        <h2>یک پیشنهاد، شروع یک جمع.</h2>
        <p>
          اگر مقصد دلخواهت در فهرست سفرها نیست، اینجا ثبتش کن. تعداد نفرات
          درخواست‌های یک مقصد و تاریخ با هم جمع می‌شود. وقتی گروه به حدنصاب
          برسد، امکان برگزاری را بررسی و جزئیات را هماهنگ می‌کنیم.
        </p>
        <div className="travel-facts">
          <div>
            <UsersRound />
            <span>
              <small>حدنصاب گروه</small>۱۵ یا ۲۰ همسفر
            </span>
          </div>
        </div>
        <p style={{ fontSize: 11 }}>
          نام و شمارهٔ تو عمومی نمی‌شود. رسیدن به حدنصاب به معنی رزرو یا برگزاری
          قطعی نیست؛ برنامه، قیمت و رضایت گروه باید تأیید شوند.
        </p>
        <div className="group-summary">
          <h3 style={{ fontSize: 17 }}>سفرهایی که دارند جور می‌شوند</h3>
          {summary.length ? (
            summary.map((s, i) => (
              <div key={i}>
                <h3>
                  {s.destination}
                  <span>
                    {fa(s.interested)} از {fa(s.threshold)} نفر
                  </span>
                </h3>
                <p>{dateLabel(s.date)}</p>
                <div className="progress-track">
                  <span
                    style={{
                      width: `${Math.min(100, (s.interested / s.threshold) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))
          ) : (
            <p>اولین پیشنهاد سفر رو تو ثبت کن!</p>
          )}
        </div>
      </div>
      <div className="form-box">
        <h2>سفرت رو پیشنهاد بده.</h2>
        <p>مقصد، زمان و جمع خودت رو مشخص کن.</p>
        {result ? (
          <div className="status-message" role="status">
            <CheckCircle2 size={26} />
            <strong>یک قدم به این سفر نزدیک‌تر شدیم.</strong>
            <p>
              کد پیگیری: <bdi>{result.reference}</bdi>
            </p>
            <p>
              الان {fa(result.interested)} نفر از حدنصاب {fa(result.threshold)}{" "}
              نفر علاقه‌مندند.
            </p>
            <p>
              {result.ready
                ? "گروه به حدنصاب رسیده؛ امکان برگزاری برای هماهنگی بررسی می‌شود."
                : "پس از تکمیل گروه، برای هماهنگی برنامه بررسی می‌شود."}
            </p>
            <Link href="/tours">
              تا آن روز، سفرهای دیگر را ببین <ArrowLeft size={14} />
            </Link>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="field">
              <label htmlFor="group-name">نام و نام خانوادگی</label>
              <input
                name="name"
                id="group-name"
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
              />
            </div>
            <div className="field">
              <label htmlFor="group-phone">شمارهٔ موبایل</label>
              <input
                name="phone"
                id="group-phone"
                type="tel"
                required
                maxLength={15}
                autoComplete="tel"
                placeholder="۰۹۱۲۱۲۳۴۵۶۷"
              />
            </div>
            <div className="field">
              <label htmlFor="group-destination">کجا بریم؟</label>
              <input
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                list="destinations"
                id="group-destination"
                required
                minLength={2}
                maxLength={80}
                placeholder="نام شهر یا منطقه"
              />
              <datalist id="destinations">
                {destinations.map((d) => (
                  <option key={d.id} value={d.name} />
                ))}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="group-date">تاریخ پیشنهادی (شمسی)</label>
              <DateField
                id="group-date"
                value={date}
                onChange={setDate}
                required
              />
            </div>
            <div className="form-row">
              <div className="field">
                <label htmlFor="group-travelers">شما چند نفرید؟</label>
                <select name="travelers" id="group-travelers">
                  {Array.from({ length: 20 }, (_, i) => (
                    <option value={i + 1} key={i}>
                      {fa(i + 1)} نفر
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="group-threshold">حدنصاب گروه</label>
                <select name="threshold" id="group-threshold">
                  <option value="15">۱۵ نفر</option>
                  <option value="20">۲۰ نفر</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="group-message">
                چیزی که باید بدونیم (اختیاری)
              </label>
              <textarea
                name="message"
                id="group-message"
                maxLength={2000}
                placeholder="نوع اقامت، مبدأ سفر، سطح فعالیت یا توضیحات دیگر…"
              />
            </div>
            <label className="form-consent">
              <input type="checkbox" required />
              <span>
                با <Link href="/policies">شرایط ثبت درخواست</Link> و پیگیری این
                سفر موافقم.
              </span>
            </label>
            {error && (
              <div className="status-message error" role="alert">
                {error}
              </div>
            )}
            <button className="button" disabled={busy}>
              {busy ? "در حال ثبت…" : "این سفر رو جور کنیم"}
              <ArrowLeft size={17} />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
