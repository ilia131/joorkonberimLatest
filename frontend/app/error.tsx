"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="not-found container">
      <h1>یک توقف کوتاه در مسیر.</h1>
      <p>بارگذاری صفحه انجام نشد. دوباره تلاش کنیم.</p>
      <button className="button" onClick={reset}>
        تلاش دوباره
      </button>
    </div>
  );
}
