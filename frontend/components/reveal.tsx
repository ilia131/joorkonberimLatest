"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
export function Reveal({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    node.classList.add("reveal-ready");
    const ob = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          node.classList.add("revealed");
          ob.disconnect();
        }
      },
      { threshold: 0.08 },
    );
    ob.observe(node);
    return () => ob.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${className}`}>
      {children}
    </div>
  );
}
export function TypedText({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(text);
  useEffect(() => {
    const node = ref.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    setValue("");
    let timer: ReturnType<typeof setInterval>;
    const ob = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        let n = 0;
        timer = setInterval(() => {
          n++;
          setValue(text.slice(0, n));
          if (n >= text.length) clearInterval(timer);
        }, 38);
        ob.disconnect();
      },
      { threshold: 0.7 },
    );
    ob.observe(node);
    return () => {
      ob.disconnect();
      clearInterval(timer);
    };
  }, [text]);
  return (
    <span ref={ref} className="typed-text" aria-label={text}>
      <span className="typed-reserve" aria-hidden="true">
        {text}
      </span>
      <span className="typed-visible" aria-hidden="true">
        {value}
      </span>
    </span>
  );
}
