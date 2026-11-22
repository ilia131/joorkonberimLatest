import { Suspense } from "react";
import { Account } from "@/components/account";
export const metadata = { title: "حساب همسفر؛ ورود و ثبت‌نام" };
export default function AccountPage() {
  return (
    <Suspense
      fallback={<div className="loading-state">در حال آماده‌سازی حساب…</div>}
    >
      <Account />
    </Suspense>
  );
}
