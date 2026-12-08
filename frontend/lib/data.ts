import catalog from "../../backend/catalog.json";
export type Tour = (typeof catalog.tours)[number];
export type Destination = (typeof catalog.destinations)[number];
export type Article = (typeof catalog.articles)[number];
export const { tours, destinations, articles } = catalog;
export const categories = [
  { id: "", label: "همهٔ سفرها" },
  { id: "nature", label: "طبیعت‌گردی" },
  { id: "culture", label: "تاریخ و فرهنگ" },
  { id: "family", label: "خانوادگی" },
  { id: "nowruz", label: "نوروز ۱۴۰۶" },
  { id: "installment", label: "سفر اقساطی" },
  { id: "surprise", label: "سورپرایز" },
  { id: "free", label: "پیاده‌روی رایگان" },
  { id: "vip", label: "ویژه و اختصاصی" },
];
export const fa = (n: number | string) =>
  String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
export const en = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
export const money = (n: number) =>
  n === 0 ? "رایگان" : new Intl.NumberFormat("fa-IR").format(n);
export const dateLabel = (s: string) => {
  const [y, m, d] = s.split("/").map(Number);
  return `${fa(d)} ${["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"][m - 1]} ${fa(y)}`;
};

const tehranCalendar = new Intl.DateTimeFormat("en-GB-u-ca-persian-nu-latn", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function pastDeparture(date: string) {
  if (!/^\d{4}\/\d{2}\/\d{2}$/.test(date)) return false;
  const parts = tehranCalendar.formatToParts();
  const today = ["year", "month", "day"]
    .map((field) => parts.find(({ type }) => type === field)?.value)
    .join("/");
  return date < today;
}
