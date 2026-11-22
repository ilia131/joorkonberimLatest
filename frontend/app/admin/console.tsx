"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type Page } from "@/lib/api";
import { reservationLabels } from "@/components/receipt-form";
import "./panel.css";

type Row = Record<string, unknown> & { id: number };
type Series = { day: string; total: number }[];
type Field = { key: string; label: string; kind?: string };
const f = (key: string, label: string, kind?: string): Field => ({key, label, kind});
const sections: Record<string, {label: string; columns: Field[]; fields?: Field[]; search?: boolean; filter?: [string, string[]]}> = {
  payments: {label: "مدیریت پرداخت‌ها", columns: [f("id", "شناسه"), f("reservation_code", "رزرو"), f("customer", "کاربر"), f("phone", "موبایل"), f("tour_title", "تور"), f("amount", "مبلغ", "money"), f("tracking_code", "پیگیری"), f("updated_at", "آخرین تغییر", "datetime"), f("payment_status", "وضعیت", "badge")], search: true, filter: ["payment_status", ["PENDING", "APPROVED", "REJECTED"]]},
  reservations: {label: "رزروها", columns: [f("reservation_code", "کد رزرو"), f("user_phone", "موبایل"), f("tour_title", "تور"), f("passenger_count", "مسافر"), f("total_price", "مبلغ", "money"), f("reservation_status", "وضعیت", "badge")], search: true, filter: ["reservation_status", ["PENDING_PAYMENT", "PENDING_REVIEW", "CONFIRMED", "PAYMENT_REJECTED", "CANCELLED", "COMPLETED", "EXPIRED"]]},
  "change-requests": {label: "درخواست‌های تغییر تاریخ", columns: [f("reservation", "شناسه رزرو"), f("new_tour", "تور جایگزین"), f("requested_start_date", "تاریخ شروع"), f("status", "وضعیت", "badge")], filter: ["status", ["PENDING", "APPROVED", "REJECTED"]]},
  tours: {label: "تورها", columns: [f("title", "عنوان"), f("start_date", "شروع"), f("price", "مبلغ", "money"), f("capacity", "ظرفیت کل"), f("available_capacity", "ظرفیت آزاد"), f("is_published", "منتشرشده", "boolean")], search: true, fields: [
    f("title", "عنوان"), f("slug", "شناسه در نشانی"), f("category", "دسته‌بندی", "categories"), f("destination", "مقصد", "destinations"),
    f("start_date", "تاریخ شروع", "date"), f("end_date", "تاریخ پایان", "date"), f("departure_time", "زمان حرکت", "time"), f("return_time", "زمان برگشت", "time"),
    f("original_price", "قیمت به تومان", "number"), f("discounted_price", "قیمت با تخفیف به تومان", "number"), f("capacity", "ظرفیت", "number"), f("origin", "مبدأ"),
    f("tour_type", "نوع تور"), f("short_description", "توضیح کوتاه"), f("description", "توضیحات", "textarea"), f("rules", "قوانین", "textarea"), f("cancellation_policy", "سیاست لغو", "textarea"),
    f("included_services", "خدمات همراه (هر مورد در یک خط)", "lines"), f("excluded_services", "خدمات جداگانه", "lines"), f("facilities", "امکانات", "lines"),
    f("main_image", "تصویر اصلی", "file"), f("is_featured", "ویژه", "boolean"), f("is_published", "منتشرشده", "boolean"),
  ]},
  users: {label: "کاربران", columns: [f("first_name", "نام"), f("last_name", "نام خانوادگی"), f("phone_number", "موبایل"), f("date_joined", "تاریخ ثبت‌نام", "datetime"), f("is_active", "فعال", "boolean")], search: true},
  categories: {label: "دسته‌بندی‌ها", columns: [f("title", "عنوان"), f("slug", "شناسه")], fields: [f("title", "عنوان"), f("slug", "شناسه"), f("description", "شرح", "textarea"), f("image", "تصویر", "file"), f("is_active", "فعال", "boolean")]},
  destinations: {label: "مقصدها", columns: [f("name", "نام"), f("slug", "شناسه")], fields: [f("name", "نام"), f("slug", "شناسه"), f("description", "شرح", "textarea"), f("image", "تصویر", "file"), f("is_active", "فعال", "boolean")]},
  banners: {label: "بنرها", columns: [f("title", "عنوان"), f("ordering", "ترتیب")], fields: [f("title", "عنوان"), f("image", "تصویر", "file"), f("link", "پیوند"), f("description", "توضیحات", "textarea"), f("starts_at", "آغاز انتشار", "datetime-local"), f("ends_at", "پایان انتشار", "datetime-local"), f("ordering", "ترتیب", "number"), f("is_active", "فعال", "boolean")]},
  faq: {label: "سؤالات متداول", columns: [f("question", "سؤال"), f("ordering", "ترتیب")], fields: [f("question", "سؤال"), f("answer", "پاسخ", "textarea"), f("ordering", "ترتیب", "number"), f("is_active", "فعال", "boolean")]},
  discounts: {label: "تخفیف‌ها", columns: [f("code", "کد"), f("percentage", "درصد"), f("fixed_amount", "مبلغ", "money")], fields: [f("code", "کد"), f("percentage", "درصد", "number"), f("fixed_amount", "مبلغ ثابت", "number"), f("start_date", "شروع", "date"), f("end_date", "پایان", "date"), f("usage_limit", "حد استفاده", "number"), f("minimum_amount", "حداقل مبلغ", "number"), f("per_user_limit", "سقف استفاده هر کاربر", "number"), f("is_active", "فعال", "boolean")]},
  reviews: {label: "نظرات", columns: [f("tour", "تور"), f("rating", "امتیاز"), f("comment", "نظر"), f("is_approved", "منتشرشده", "boolean")]},
  "bank-settings": {label: "اطلاعات کارت بانکی", columns: [f("account_holder", "صاحب حساب"), f("bank_name", "بانک"), f("card_number", "شماره کارت"), f("is_active", "فعال", "boolean")], fields: [f("account_holder", "صاحب حساب"), f("bank_name", "بانک"), f("card_number", "شماره کارت"), f("description", "توضیحات", "textarea"), f("is_active", "فعال", "boolean")]},
};
const stats: Record<string, string> = {
  users: "کاربران", tours: "تورها", published: "تورهای منتشرشده", reservations: "رزروها", today: "رزروهای امروز",
  pending_reservations: "رزروهای در انتظار پرداخت", pending: "پرداخت‌های در انتظار بررسی", approved: "پرداخت‌های تأییدشده",
  rejected: "پرداخت‌های ردشده", pending_amount: "مبلغ در انتظار بررسی (تومان)", rejected_amount: "مبلغ رسیدهای ردشده (تومان)", revenue: "درآمد کل (تومان)", month_revenue: "درآمد ماه (تومان)",
};

function localDateTime(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function display(row: Record<string, unknown>, field: Field) {
  const value = row[field.key];
  if (value === null || value === undefined || value === "") return "—";
  if (field.kind === "badge") return <span className="staff-badge">{reservationLabels[String(value)] || String(value)}</span>;
  if (field.kind === "boolean") return value ? "بله" : "خیر";
  if (field.kind === "money") return Number(value).toLocaleString("fa-IR");
  if (field.kind === "datetime") return new Date(String(value)).toLocaleString("fa-IR");
  return String(value);
}

export function AdminConsole() {
  const [identity, setIdentity] = useState<{is_staff: boolean}>();
  const [checked, setChecked] = useState(false);
  const [section, setSection] = useState("overview");
  const [overview, setOverview] = useState<Record<string, number | Series>>({});
  const [rows, setRows] = useState<Page<Row>>();
  const [detail, setDetail] = useState<Row>();
  const [choices, setChoices] = useState<Record<string, Row[]>>({});
  const [extra, setExtra] = useState<Row[]>([]);
  const [recent, setRecent] = useState<Record<string, Row[]>>({});
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [criteria, setCriteria] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const config = sections[section];
  const path = `/v1/admin/${section}/`;
  useEffect(() => {api<{is_staff: boolean}>("/v1/auth/me/").then(setIdentity).catch(() => {}).finally(() => setChecked(true));}, []);

  async function load() {
    if (section === "overview") {
      const dashboard = await api<Record<string, number | Series>>("/v1/admin/overview/");
      setOverview(dashboard);
      const lists = await Promise.allSettled(["payments", "reservations", "users"].map(async (key) =>
        [key, (await api<Page<Row>>(`/v1/admin/${key}/`)).results.slice(0, 4)] as const));
      setRecent(Object.fromEntries(lists.flatMap((result) => result.status === "fulfilled" ? [result.value] : [])));
      return;
    }
    const params = new URLSearchParams(criteria);
    params.set("page", String(page));
    if (query) params.set("search", query);
    setRows(await api<Page<Row>>(`${path}?${params}`));
  }
  useEffect(() => {
    if (!identity?.is_staff) return;
    let current = true;
    setError("");
    setRows(undefined);
    load().catch((err: Error) => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [identity, section, page, query, criteria]);

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try { await operation(); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  async function open(row: Row) {
    setExtra([]);
    if (section === "tours") {
      const pairs = await Promise.all(["categories", "destinations"].map(async (key) => {
        const items: Row[] = [];
        for (let lookupPage = 1; ; lookupPage++) {
          const result = await api<Page<Row>>(`/v1/admin/${key}/?page=${lookupPage}`);
          items.push(...result.results);
          if (!result.next) break;
        }
        return [key, items] as const;
      }));
      setChoices(Object.fromEntries(pairs));
    }
    const needsDetail = row.id && ["payments", "reservations"].includes(section);
    setDetail(needsDetail ? await api<Row>(`${path}${row.id}/`) : row);
    if (section === "users") setExtra((await api<Page<Row>>(`/v1/admin/reservations/?user=${row.id}`)).results);
    if (section === "reservations") setExtra((await api<Page<Row>>(`/v1/admin/change-requests/?reservation=${row.id}`)).results);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || !config.fields) return;
    const source = new FormData(event.currentTarget);
    const body = new FormData();
    const json: Record<string, unknown> = {};
    for (const field of config.fields) {
      const value = source.get(field.key);
      if (field.kind === "file") {
        if (value instanceof File && value.size) body.set(field.key, value);
      } else if (field.kind === "lines") {
        body.set(field.key, JSON.stringify(String(value ?? "").split("\n").map((line) => line.trim()).filter(Boolean)));
      } else if (field.kind === "boolean") {
        body.set(field.key, String(source.has(field.key))); json[field.key] = source.has(field.key);
      } else {
        body.set(field.key, field.kind === "datetime-local" && value ? new Date(String(value)).toISOString() : String(value ?? ""));
        json[field.key] = field.kind === "number" ? (value === "" ? (field.key === "minimum_amount" ? 0 : null) : Number(value)) : value;
      }
    }
    await run(async () => {
      await api(detail.id ? `${path}${detail.id}/` : path, section === "discounts" ? json : body, detail.id ? "PATCH" : "POST");
      setDetail(undefined); setMessage("ذخیره شد."); await load();
    });
  }

  const navigate = (key: string) => { setSection(key); setDetail(undefined); setCriteria(""); setQuery(""); setPage(1); setMessage(""); };
  if (!checked) return <p className="loading-state">در حال بررسی حساب…</p>;
  if (!identity?.is_staff) return <section className="container"><h1>مدیریت جور کن بریم</h1><Link className="button" href="/account?next=/admin">ورود مدیر</Link></section>;
  return <main className="staff-panel container" dir="rtl">
    <nav aria-label="منوی مدیریت" className="staff-nav">
      <button className={section === "overview" ? "selected" : ""} onClick={() => navigate("overview")}>نمای کلی</button>
      {Object.entries(sections).map(([key, val]) => <button key={key} className={section === key ? "selected" : ""} onClick={() => navigate(key)}>{val.label}</button>)}
      <a href="/django-admin/">مدیریت Django</a>
    </nav>
    <section className="staff-content">
      <header className="staff-header"><h1>{config?.label || "نمای کلی مدیریت"}</h1><Link href="/account">حساب کاربری</Link></header>
      {error && <p role="alert" className="status-message error">{error}</p>}
      {message && <p role="status" className="status-message">{message}</p>}
      {section === "overview" ? <>
        <div className="staff-stats">{Object.entries(stats).map(([key, label]) => <article key={key}><p>{label}</p><strong>{typeof overview[key] === "number" ? overview[key].toLocaleString("fa-IR") : "—"}</strong></article>)}</div>
        <div className="staff-charts">{([["revenue_series", "درآمد روزانه (تومان)"], ["reservation_series", "رزرو روزانه"]] as const).map(([key, label]) => {
          const series = (overview[key] as Series | undefined) ?? [];
          const max = Math.max(1, ...series.map((item) => item.total));
          return <article key={key}><h2>{label}</h2>{series.map((item) => <p key={item.day}><label>{new Date(item.day).toLocaleDateString("fa-IR")} <meter value={item.total} max={max} /> {item.total.toLocaleString("fa-IR")}</label></p>)}</article>;
        })}</div>
        {Object.entries(recent).map(([key, entries]) => <article key={key}><h2>آخرین {sections[key].label.replace("مدیریت ", "")}</h2>
          <ul>{entries.map((row) => <li key={row.id}>{String(row.reservation_code ?? row.phone_number)} · {String(row.tour_title ?? row.first_name ?? "")}</li>)}</ul></article>)}
      </> : <>
        <form key={section} className="staff-filters" onSubmit={(event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          setQuery(String(values.get("query") ?? ""));
          values.delete("query");
          const filters = new URLSearchParams();
          for (const [name, value] of values) if (value) filters.set(name, ["after", "before"].includes(name) ? new Date(String(value)).toISOString() : String(value));
          setCriteria(filters.toString()); setPage(1);
        }}>
          {config.search && <label>جستجو<input name="query" /></label>}
          {config.filter && <label>وضعیت<select name={config.filter[0]}><option value="">همه</option>
            {config.filter[1].map((value) => <option key={value} value={value}>{reservationLabels[value]}</option>)}</select></label>}
          {["payments", "reservations"].includes(section) && <><label>از تاریخ<input type="datetime-local" name="after" /></label><label>تا تاریخ<input type="datetime-local" name="before" /></label></>}
          {section === "payments" && <><label>حداقل مبلغ<input type="number" min="0" name="min_amount" /></label><label>حداکثر مبلغ<input type="number" min="0" name="max_amount" /></label></>}
          {(config.search || config.filter) && <button className="button" type="submit">اعمال</button>}
          {config.fields && <button className="button" type="button" disabled={busy} onClick={() => run(() => open({id: 0}))}>افزودن</button>}
          {section === "payments" && <a className="button outline" href="/api/v1/admin/payments/export/">خروجی Excel درآمد</a>}
        </form>
        <div className="staff-table"><table><thead><tr>{config.columns.map((field) => <th key={field.key}>{field.label}</th>)}<th>عملیات</th></tr></thead>
          <tbody>{rows?.results.map((row) => <tr key={row.id}>{config.columns.map((field) => <td key={field.key}>{display(row, field)}</td>)}
            <td><button className="text-link" disabled={busy} onClick={() => run(() => open(row))}>جزئیات</button></td></tr>)}</tbody>
        </table></div>
        {rows?.count === 0 && <p>موردی پیدا نشد.</p>}
        {rows?.previous && <button className="button outline" onClick={() => setPage(page - 1)}>صفحه قبل</button>}
        {rows?.next && <button className="button outline" onClick={() => setPage(page + 1)}>صفحه بعد</button>}
      </>}
      {detail && <div className="staff-overlay" role="presentation">
        <section className="staff-dialog" role="dialog" aria-modal="true" aria-label={config.label}>
          <header className="staff-header"><h2>{config.label}</h2><button className="button outline" onClick={() => setDetail(undefined)}>بستن</button></header>
          
          {error && <p role="alert" className="status-message error">{error}</p>}
          {config.fields ? <form className="staff-fields" key={detail.id} onSubmit={save}>
            {config.fields.map((field) => {
              const value = detail[field.key];
              return <label key={field.key}>{field.label}
                {field.kind === "boolean" ? <input name={field.key} type="checkbox" defaultChecked={Boolean(value ?? field.key === "is_active")} />
                  : field.kind === "file" ? <input name={field.key} type="file" accept="image/*" />
                  : field.kind === "textarea" || field.kind === "lines" ? <textarea name={field.key} defaultValue={Array.isArray(value) ? value.join("\n") : String(value ?? "")} />
                  : choices[field.kind ?? ""] ? <select required name={field.key} defaultValue={String(value ?? "")}>
                    <option value="">انتخاب کنید</option>{choices[field.kind!].map((entry) => <option value={entry.id} key={entry.id}>{String(entry.title || entry.name)}</option>)}
                  </select>
                  : <input name={field.key} type={field.kind || "text"} defaultValue={field.kind === "datetime-local" && value ? localDateTime(String(value)) : String(value ?? "")} />}
              </label>;
            })}
            <button className="button" disabled={busy}>ذخیره</button>
            {!!detail.id && <button type="button" className="button outline" disabled={busy} onClick={() => {
              if (confirm("این مورد حذف شود؟")) void run(async () => {await api(`${path}${detail.id}/`, undefined, "DELETE"); setDetail(undefined); await load();});
            }}>حذف</button>}
          </form> : <dl>{config.columns.map((field) => <div key={field.key}><dt>{field.label}</dt><dd>{display(detail, field)}</dd></div>)}</dl>}
          {section === "tours" && !!detail.id && <div>
            {(detail.images as Row[] | undefined)?.map((image) => <p key={image.id}><a href={new URL(String(image.image), "https://local.invalid").pathname} target="_blank" rel="noreferrer">{String(image.alt_text || "نمایش تصویر")}</a> <button className="text-link" onClick={() => run(async () => {
              await api(`/v1/admin/tour-images/${image.id}/`, undefined, "DELETE"); setDetail(await api<Row>(`${path}${detail.id}/`));
            })}>حذف تصویر</button></p>)}
            <form onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              data.set("tour", String(detail.id));
              void run(async () => {await api("/v1/admin/tour-images/", data); setDetail(await api<Row>(`${path}${detail.id}/`));});
            }}><label>تصویر گالری<input name="image" type="file" accept="image/*" required /></label><label>متن جایگزین<input name="alt_text" /></label><button className="button" disabled={busy}>افزودن تصویر</button></form>
          </div>}
          {section === "payments" && <>
            <p>مبلغ مورد انتظار {display(detail, f("expected_amount", "", "money"))} تومان · {String(detail.passenger_count ?? "—")} مسافر</p>
            <p>زمان ثبت اولیه {display(detail, f("created_at", "", "datetime"))}</p>
            {detail.receipt_url ? <a href={String(detail.receipt_url)} target="_blank" rel="noreferrer">باز کردن رسید در اندازه کامل</a> : <p>رزرو بدون واریز</p>}
            <p>مدیر بررسی‌کننده {String(detail.reviewer || "—")} · {display(detail, f("reviewed_at", "", "datetime"))}</p>
            <p>{String(detail.admin_note ?? "")} · {String(detail.internal_note ?? "")}</p>
            <ul>{(detail.history as Record<string, unknown>[] ?? []).map((event, i) => <li key={i}>{String(event.action)} · {String(event.description)} · {display(event, f("created_at", "", "datetime"))}</li>)}</ul>
          </>}
          {section === "reservations" && <>
            <ul>{(detail.passengers as Record<string, unknown>[] ?? []).map((person) => <li key={String(person.national_id)}>{String(person.first_name)} {String(person.last_name)} · {String(person.national_id)} · {String(person.birth_date)}</li>)}</ul>
            {["PENDING_PAYMENT", "PENDING_REVIEW", "PAYMENT_REJECTED", "CONFIRMED"].includes(String(detail.reservation_status)) && <form className="staff-fields" onSubmit={(event) => {
              event.preventDefault();
              const note = new FormData(event.currentTarget).get("note");
              if (confirm("رزرو لغو شود؟")) void run(async () => {
                setDetail(await api<Row>(`${path}${detail.id}/cancel/`, {note})); setMessage("رزرو لغو شد."); await load();
              });
            }}><label>دلیل لغو<textarea name="note" required maxLength={3000} /></label><button className="button outline" disabled={busy}>لغو رزرو</button></form>}
            {Boolean(detail.payment_id) && <button className="text-link" onClick={() => run(async () => {
              const payment = await api<Row>(`/v1/admin/payments/${detail.payment_id}/`); navigate("payments"); setDetail(payment);
            })}>مشاهده پرداخت</button>}
          </>}
          {["users", "reservations"].includes(section) && extra.map((row) => <p key={row.id}>{String(row.reservation_code ?? row.requested_start_date)} · {reservationLabels[String(row.reservation_status ?? row.status)]}</p>)}
          {section === "users" && <button className="button" disabled={busy} onClick={() => run(async () => {setDetail(await api<Row>(`${path}${detail.id}/activity/`, {is_active: !detail.is_active}, "PATCH")); await load();})}>{detail.is_active ? "غیرفعال‌کردن" : "فعال‌کردن"}</button>}
          {section === "reviews" && <button className="button" disabled={busy} onClick={() => run(async () => {setDetail(await api<Row>(`${path}${detail.id}/`, {is_approved: !detail.is_approved}, "PATCH")); await load();})}>{detail.is_approved ? "لغو انتشار" : "تأیید نظر"}</button>}
          {((section === "payments" && detail.payment_status === "PENDING") || (section === "change-requests" && detail.status === "PENDING")) && <form className="staff-fields" onSubmit={(event) => {
            event.preventDefault();
            const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
            const values = Object.fromEntries(new FormData(event.currentTarget));
            void run(async () => {setDetail(await api<Row>(`${path}${detail.id}/${action}/`, values)); setMessage("نتیجه بررسی ثبت شد."); await load();});
          }}>
            <label>توضیح برای مسافر<textarea name="note" /></label>
            {section === "payments" && <label>یادداشت داخلی<textarea name="internal_note" /></label>}
            <button className="button" value="approve" disabled={busy}>تأیید</button><button className="button outline" value="reject" disabled={busy}>رد</button>
          </form>}
        </section>
      </div>}
    </section>
  </main>;
}
