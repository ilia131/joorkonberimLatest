export default function Loading() {
  return (
    <div className="loading-state" role="status" style={{minHeight:"calc(100svh - 64px)"}}>
      <span className="load-ring" />
      در حال آماده‌سازی سفر…
    </div>
  );
}
