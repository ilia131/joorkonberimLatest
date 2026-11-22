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
