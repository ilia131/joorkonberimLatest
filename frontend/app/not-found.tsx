import Link from "next/link";
import { Compass, ArrowLeft } from "lucide-react";
export default function NotFound() {
  return (
    <div className="not-found container">
      <Compass size={50} style={{ color: "var(--sage)", marginBottom: 20 }} />
      <h1>انگار از مسیر دور شدیم.</h1>
      <p>این صفحه پیدا نشد؛ اما سفرهای خوب هنوز سر جاشونه.</p>
      <Link href="/tours" className="button">
        برگردیم به سفرها
        <ArrowLeft size={17} />
      </Link>
    </div>
  );
}
