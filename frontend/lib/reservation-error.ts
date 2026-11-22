import { APIError } from "./api";

const labels: Record<string, string> = {
  tour: "تور", contact_phone: "شماره موبایل تماس", passengers: "مسافران",
  first_name: "نام", last_name: "نام خانوادگی", national_id: "کد ملی",
  birth_date: "تاریخ تولد", passenger_type: "نوع مسافر", discount_code: "کد تخفیف",
};

function validationMessages(details: unknown, label = ""): string[] {
  if (typeof details === "string") {
    const persian = /[\u0600-\u06ff]/.test(details) && !/[<>]/.test(details);
    const message = persian ? details : /required|null|blank/i.test(details)
      ? "این فیلد را تکمیل کنید." : "مقدار واردشده معتبر نیست.";
    return [label ? `${label} — ${message}` : message];
  }
  if (Array.isArray(details)) {
    return details.flatMap((value, index) => validationMessages(value,
      label === "مسافران" && typeof value === "object" && value !== null ? `مسافر ${index + 1}` : label));
  }
  if (!details || typeof details !== "object") return [];
  return Object.entries(details).flatMap(([key, value]) => {
    if (["detail", "non_field_errors", "errors"].includes(key)) return validationMessages(value, label);
    return labels[key] ? validationMessages(value, label ? `${label}، ${labels[key]}` : labels[key]) : [];
  });
}

export function reservationError(error: unknown): string[] {
  if (error instanceof TypeError) return ["ارتباط با سرور برقرار نشد. لطفاً اینترنت را بررسی کرده و دوباره تلاش کنید."];
  if (!(error instanceof APIError)) return ["ثبت درخواست انجام نشد. لطفاً دوباره تلاش کنید."];
  switch (error.status) {
    case 401: return ["لطفاً دوباره وارد حساب کاربری شوید."];
    case 403: return ["امکان ثبت رزرو با دسترسی فعلی وجود ندارد. لطفاً دوباره وارد حساب شوید."];
    case 404: return ["این تور برای رزرو در دسترس نیست."];
    case 429: return ["تعداد درخواست‌ها به سقف مجاز رسیده است. لطفاً کمی بعد دوباره تلاش کنید."];
    case 400:
    case 422: {
      const messages = validationMessages(error.details);
      return messages.length ? messages : ["لطفاً اطلاعات رزرو را بررسی کنید."];
    }
    default: return ["ثبت درخواست در حال حاضر ممکن نیست. لطفاً کمی بعد دوباره تلاش کنید."];
  }
}
