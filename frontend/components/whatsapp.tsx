export function WhatsAppIcon({ size = 22 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.8 11.8a8.8 8.8 0 0 1-13 7.7L3 21l1.5-4.6A8.8 8.8 0 1 1 20.8 11.8Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M8.4 7.1c-.3-.1-.7 0-.9.3-.5.6-.8 1.3-.5 2.3.7 2.8 3.2 5.4 6.1 6.3 1 .3 1.9.1 2.5-.5.3-.3.4-.7.3-1l-2.1-1c-.3-.1-.5 0-.7.3l-.5.6c-1.6-.6-2.8-1.8-3.5-3.4l.6-.6c.2-.2.3-.4.2-.7L8.4 7.1Z" fill="currentColor"/></svg>;
}
export const whatsappHref = (number: string) => `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent("سلام، برای مشاورهٔ سفر در جور کن بریم پیام می‌دهم.")}`;
