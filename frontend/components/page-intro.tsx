import Link from "next/link";
import { ChevronLeft } from "lucide-react";
export function Breadcrumb({
  items = [],
}: {
  items?: { label: string; href?: string }[];
}) {
  return (
    <nav className="breadcrumb" aria-label="مسیر صفحه">
      <Link href="/">خانه</Link>
      {items.map((it, i) => (
        <span
          key={i}
          style={{ display: "inline-flex", alignItems: "center", gap: 9 }}
        >
          <ChevronLeft size={12} />
          {it.href ? (
            <Link href={it.href}>{it.label}</Link>
          ) : (
            <span>{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
export function PageIntro({
  title,
  eyebrow,
  description,
  items,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  items?: { label: string; href?: string }[];
}) {
  return (
    <div className="page-intro">
      <Breadcrumb items={items || [{ label: title }]} />
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
  );
}
