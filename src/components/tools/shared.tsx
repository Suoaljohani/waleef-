"use client";

import Link from "next/link";
import { MessageCircleHeart } from "lucide-react";

export function ToolShell({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 md:py-14">
      <Link href="/tools" className="text-sm text-plum hover:underline">← أدواتي</Link>
      <h1 className="mt-4 text-3xl font-bold text-plum">{title}</h1>
      <p className="mt-3 text-lg text-ink-soft">{intro}</p>
      <div className="mt-8">{children}</div>
      <p className="mt-10 rounded-2xl bg-beige/70 px-4 py-3 text-xs leading-relaxed text-ink-soft">
        هذا التمرين للوعي الذاتي والتثقيف العام فقط، وليس أداة تشخيص ولا يعطي نتائج سريرية. ما نحفظ إجاباتك على خوادمنا.
        إذا كنت في خطر، <Link href="/help#urgent" className="font-medium text-plum underline">اطلب المساعدة العاجلة</Link>.
      </p>
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-[var(--radius-xl2)] border border-line/70 bg-cream-light p-6 shadow-soft ${className}`}>{children}</div>;
}

export function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`min-h-11 rounded-full px-4 py-2 text-sm transition ${
        selected ? "bg-plum text-cream" : "bg-cream text-ink ring-1 ring-line hover:ring-rose"
      }`}
    >
      {children}
    </button>
  );
}

export function PrimaryButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`rounded-full bg-rose px-6 py-3 font-semibold text-ink transition hover:bg-rose-deep hover:text-cream disabled:bg-beige disabled:text-taupe ${props.className ?? ""}`}
    />
  );
}

export function GhostButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`rounded-full border border-plum/30 px-6 py-3 text-plum transition hover:bg-beige ${props.className ?? ""}`}
    />
  );
}

/** Hands the reflection to the chat composer (prefill only — never auto-sent). */
export function TalkToWaleef({ text }: { text: string }) {
  return (
    <Link
      href={`/chat?draft=${encodeURIComponent(text.slice(0, 600))}`}
      className="inline-flex items-center gap-2 rounded-full bg-plum px-5 py-2.5 text-sm font-semibold text-cream transition hover:bg-plum-deep"
    >
      <MessageCircleHeart className="size-4" aria-hidden /> أكمل التفكير مع وليف
    </Link>
  );
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const { label, id, ...rest } = props;
  return (
    <label htmlFor={id} className="block">
      <span className="mb-2 block font-medium text-ink">{label}</span>
      <textarea
        id={id}
        rows={3}
        dir="auto"
        {...rest}
        className="w-full resize-y rounded-2xl border border-line bg-cream px-4 py-3 text-ink placeholder:text-taupe focus:border-rose focus:ring-2 focus:ring-rose/30 focus:outline-none"
      />
    </label>
  );
}
