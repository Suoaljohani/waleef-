import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { TOOLS } from "./registry";

export const metadata: Metadata = { title: "أدواتي" };

export default function ToolsPage() {
  return (
    <>
      <PageHeader eyebrow="أدواتي" title="تمارين صغيرة، وعي أكبر" intro="أدوات خفيفة تساعدك تلاحظ مشاعرك وتنظّم أفكارك. ما تعطي تشخيص ولا درجات، وما نحفظ إجاباتك على خوادمنا." />
      <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((t) => (
            <li key={t.slug}>
              <Link href={`/tools/${t.slug}`} className="group flex h-full flex-col rounded-[var(--radius-xl2)] border border-line/70 bg-cream-light p-6 shadow-soft transition hover:-translate-y-0.5 hover:border-rose/60 hover:shadow-lift">
                <span className={`grid size-12 place-items-center rounded-2xl ${t.tint}`}>
                  <t.icon className="size-6 text-plum-deep" aria-hidden />
                </span>
                <h2 className="mt-5 text-lg font-semibold text-ink">{t.title}</h2>
                <p className="mt-2 flex-1 text-sm text-ink-soft">{t.blurb}</p>
                <span className="mt-5 flex items-center justify-between text-xs text-taupe">
                  <span>{t.duration}</span>
                  <ArrowLeft className="size-4 text-plum transition group-hover:-translate-x-1" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
