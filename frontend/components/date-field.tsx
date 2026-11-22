"use client";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { en } from "@/lib/data";
export function DateField({
  value,
  onChange,
  id = "travel-date",
  required = false,
}: {
  value: string;
  onChange: (v: string) => void;
  id?: string;
  required?: boolean;
}) {
  return (
    <DatePicker
      id={id}
      value={
        value
          ? new DateObject({
              date: value,
              format: "YYYY/MM/DD",
              calendar: persian,
              locale: persian_fa,
            })
          : undefined
      }
      onChange={(v) => onChange(v ? en(v.format("YYYY/MM/DD")) : "")}
      calendar={persian}
      locale={persian_fa}
      format="YYYY/MM/DD"
      minDate={new DateObject({ calendar: persian })}
      calendarPosition="bottom-right"
      inputClass="date-input"
      containerClassName="date-container"
      placeholder="تاریخ شمسی سفر"
      editable={false}
      inputMode="none"
      aria-label="تاریخ شمسی سفر"
      required={required}
      portal
    />
  );
}
