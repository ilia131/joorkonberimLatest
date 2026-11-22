"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Compass, SlidersHorizontal, ArrowUpLeft } from "lucide-react";
import { TourCard } from "./tour-ui";
import { DateField } from "./date-field";
import { categories, fa, type Tour, type Destination } from "@/lib/data";
import { api, type Page } from "@/lib/api";
export function TourBrowser() {
  const p = useSearchParams();
  const [filterOpen, setFilterOpen] = useState(false);
  const q = p.get("q") || "",
    category = p.get("category") || "",
    destination = p.get("destination") || "",
    date = p.get("date") || "",
    travelers = p.get("travelers") || "1";
  function update(key: string, value: string) {
    const next = new URLSearchParams(p.toString());
    if (key !== "page") next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    window.history.replaceState(
      null,
      "",
      `/tours${next.size ? "?" + next.toString() : ""}`,
    );
  }
  const setQ = (v: string) => update("q", v),
    setCategory = (v: string) => update("category", v),
    setDestination = (v: string) => update("destination", v),
    setDate = (v: string) => update("date", v),
    setTravelers = (v: string) => update("travelers", v);
  const [sort, setSort] = useState("default");
  const page = Math.max(1, Number(p.get("page") || 1) || 1);
  const [catalog, setCatalog] = useState<Page<Tour>>();
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {api<Destination[]>("/destinations").then(setDestinations).catch(() => {});}, []);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setApiError("");
    const search = new URLSearchParams({q, category, destination, date, travelers, sort, page: String(page)});
    const timer = window.setTimeout(() => {
      api<Page<Tour>>(`/tours?${search}`)
        .then((result) => {if (current) setCatalog(result);})
        .catch(() => {if (current) {setCatalog(undefined); setApiError("دریافت فهرست سفرها ناموفق بود.");}})
        .finally(() => {if (current) setLoading(false);});
    }, 150);
    return () => {current = false; clearTimeout(timer);};
  }, [q, category, destination, date, travelers, sort, page]);
  const results = catalog?.results ?? [];
  const reset = () => {setSort("default"); window.history.replaceState(null, "", "/tours");};
  return (
    <div className="tours-layout">
      <aside
        className={`filters ${filterOpen ? "is-open" : ""}`}
        aria-label="فیلتر سفرها"
      >
        <button
          className="mobile-filter-toggle"
          onClick={() => setFilterOpen(!filterOpen)}
          aria-expanded={filterOpen}
        >
          <SlidersHorizontal size={17} />
          فیلتر و انتخاب سفر<span>{filterOpen ? "−" : "+"}</span>
        </button>
        <div className="filter-inner">
          <h2>
            <SlidersHorizontal size={16} /> سفر، به انتخاب تو
          </h2>
          <div className="filter-fields">
            <div className="field">
              <label htmlFor="tour-q">جست‌وجوی سفر</label>
              <input
                id="tour-q"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="نام شهر یا حال‌وهوای سفر…"
              />
            </div>
            <div className="field">
              <label htmlFor="tour-destination">مقصد</label>
              <select
                id="tour-destination"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              >
                <option value="">همه جای ایران</option>
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="filter-date">تاریخ شمسی</label>
              <DateField id="filter-date" value={date} onChange={setDate} />
            </div>
            <div className="field">
              <label htmlFor="filter-travelers">تعداد مسافران</label>
              <select
                id="filter-travelers"
                value={travelers}
                onChange={(e) => setTravelers(e.target.value)}
              >
                {Array.from({ length: 20 }, (_, i) => (
                  <option value={i + 1} key={i}>
                    {fa(i + 1)} نفر
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label>سبک سفر</label>
            <div className="filter-chips">
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  className={category === c.id ? "active" : ""}
                  aria-pressed={category === c.id}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
          <button className="filter-reset" onClick={reset}>
            پاک کردن فیلترها
          </button>
        </div>
      </aside>
      <div>
        <div className="results-toolbar">
          <span>{fa(catalog?.count ?? 0)} سفر، برای ساختن یک خاطره</span>
          <label>
            مرتب‌سازی{" "}
            <select
              aria-label="مرتب‌سازی سفرها"
              value={sort}
              onChange={(e) => {setSort(e.target.value); update("page", "");}}
            >
              <option value="default">پیشنهاد ما</option>
              <option value="date">نزدیک‌ترین حرکت</option>
              <option value="price-low">کمترین هزینه</option>
              <option value="price-high">بیشترین هزینه</option>
            </select>
          </label>
        </div>
        {apiError && <p className="sample-alert">{apiError}</p>}
        {loading && <p className="loading-state" role="status">در حال پیدا کردن سفرها…</p>}
        <div className="tour-results">
          {results.map((t, i) => (
            <TourCard key={t.id} tour={t} index={i} />
          ))}
          {!loading && !apiError && !results.length && (
            <div className="empty-state">
              <Compass size={40} />
              <h2>این سفر هنوز جور نشده!</h2>
              <p>فیلترها را تغییر بده یا مقصد دلخواهت را پیشنهاد کن.</p>
              <Link href="/group-request" className="button">
                پیشنهاد سفر من
                <ArrowUpLeft size={18} />
              </Link>
              <br />
              <button className="filter-reset" onClick={reset}>
                دیدن همهٔ سفرها
              </button>
            </div>
          )}
        </div>
        {catalog?.previous && <button className="button outline" onClick={() => update("page", String(page - 1))}>صفحه قبل</button>}
        {catalog?.next && <button className="button outline" onClick={() => update("page", String(page + 1))}>صفحه بعد</button>}
        {results.some((tour) => tour.sample) && <p className="sample-note">
          برنامه‌ها و قیمت‌های فعلی نمونه‌اند. جزئیات و ظرفیت پیش از رزرو نهایی
          تأیید می‌شوند.
        </p>}
      </div>
    </div>
  );
}
