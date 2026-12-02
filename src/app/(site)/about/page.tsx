import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { LogoMark } from "@/components/Logo";

export const metadata: Metadata = { title: "عن مساحة تفهمك" };

const PRINCIPLES = [
  ["الإنسان قبل الآلة", "التقنية هنا عشان تخدمك، مو العكس."],
  ["التعاطف قبل النصيحة", "نسمع ونفهم أول، وبعدين نفكر سوا."],
  ["الفهم قبل الافتراض", "ما نفترض سبب اللي تحس فيه."],
  ["الدليل قبل الادعاء", "المعلومات من مصادر سعودية رسمية فقط."],
  ["الخصوصية قبل التحليلات", "ما نحتاج نعرف مين أنت عشان نساعدك."],
  ["البساطة قبل التعقيد", "تدخل وتبدأ، بدون خطوات زايدة."],
  ["السلامة قبل التفاعل", "هدفنا إنك تكون بخير، مو إنك تطوّل معنا."],
  ["لهجتنا قبل اللغة الآلية", "نتكلم مثل ما نتكلم مع بعض."],
];

export default function AboutPage() {
  return (
    <>
      <PageHeader eyebrow="عن مساحة تفهمك" title="مساحة آمنة للفهم، الوعي، والاهتمام بنفسك." intro="منصة سعودية للتوعية بالعافية النفسية، مصممة بالأساس للموظفين: تساعدك تفهم مشاعرك، وتتعامل مع ضغوط العمل والحياة، وتوصل لمعلومات موثوقة — بلهجتنا وبدون أحكام." />
      <div className="mx-auto max-w-6xl space-y-16 px-4 pb-16 sm:px-6">
        <section className="grid items-center gap-8 rounded-[var(--radius-xl2)] bg-beige/70 p-7 sm:p-10 md:grid-cols-[auto_1fr]">
          <LogoMark size={96} />
          <div>
            <h2 className="text-2xl font-semibold text-plum">وش يعني الشعار؟</h2>
            <p className="mt-3 text-ink-soft">
              خطّين مفتوحين يحتضنون نقطة صغيرة: الخط الخارجي هو المساحة الآمنة، والداخلي هو الفهم، والنقطة هي أنت. الشكل مفتوح من فوق لأن المساحة ما تحبسك — تحتويك وتخليك حر.
            </p>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-plum">مبادئنا</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRINCIPLES.map(([t, b], i) => (
              <li key={t} className="rounded-2xl bg-cream-light p-5 ring-1 ring-line/70">
                <span className="ltr text-sm font-semibold text-rose-deep">0{i + 1}</span>
                <h3 className="mt-2 font-semibold text-ink">{t}</h3>
                <p className="mt-1 text-sm text-ink-soft">{b}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-[var(--radius-xl2)] bg-cream-light p-7 ring-1 ring-line/70">
            <h2 className="text-xl font-semibold text-plum">وش هي مساحة تفهمك</h2>
            <ul className="mt-4 list-disc space-y-2 ps-5 text-ink-soft marker:text-rose">
              <li>رفيقة محادثة (وليف) تساعدك تفهم مشاعرك.</li>
              <li>محتوى توعوي من مصادر سعودية رسمية معتمدة.</li>
              <li>أدوات بسيطة للوعي الذاتي.</li>
              <li>توجيه واضح للمساعدة المختصة عند الحاجة.</li>
            </ul>
          </div>
          <div className="rounded-[var(--radius-xl2)] bg-plum p-7 text-cream">
            <h2 className="text-xl font-semibold">وش هي مو</h2>
            <ul className="mt-4 list-disc space-y-2 ps-5 text-cream/85 marker:text-pink">
              <li>مو عيادة نفسية، ولا أداة تشخيص.</li>
              <li>ما تصف أدوية ولا تغني عن المختصين.</li>
              <li>مو خدمة طوارئ ولا تراقب المحادثات.</li>
              <li>مو أداة لتقييم الموظفين أو مراقبتهم.</li>
            </ul>
          </div>
        </section>

        <div className="text-center">
          <Link href="/chat" className="inline-flex rounded-full bg-rose px-7 py-3.5 font-semibold text-ink hover:bg-rose-deep hover:text-cream">ابدأ محادثتك مع وليف</Link>
        </div>
      </div>
    </>
  );
}
