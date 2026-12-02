import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy, Phone } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { getSettings } from "@/lib/store/settings";

export const metadata: Metadata = { title: "المساعدة والموارد" };
export const dynamic = "force-dynamic";

const FAQ = [
  { q: "هل وليف إنسانة أو أخصائية نفسية؟", a: "لا. وليف رفيقة رقمية تعمل بالذكاء الاصطناعي، تساعدك تفهم مشاعرك وتشاركك معلومات من مصادر سعودية رسمية معتمدة. ما تشخّص، وما تصف أدوية، وما تغني عن المختص." },
  { q: "هل أحد يقرأ محادثتي؟", a: "لا. ما فيه أحد يراقب المحادثات، ولا تقدر إدارة المنصة أو جهة عملك تطّلع عليها. الإدارة تشوف أرقام إجمالية فقط (مثل عدد الجلسات)." },
  { q: "هل أحتاج أسجّل؟", a: "لا. ما نطلب اسم ولا إيميل ولا رقم جوال ولا رقم وظيفي." },
  { q: "كم تبقى محادثتي محفوظة؟", a: "تنحذف تلقائياً بعد انتهاء مدة الجلسة، وتقدر تمسحها نهائياً في أي وقت من قائمة الخيارات في المحادثة." },
  { q: "إذا كنت في أزمة، هل وليف تتصل بأحد؟", a: "لا. وليف ما تقدر تتصل بأي جهة. إذا كنت في خطر اتصل بنفسك على 997 أو 911 حيث تتوفر الخدمة، أو تواصل مع شخص تثق فيه." },
  { q: "من وين تجي المعلومات؟", a: "المعلومات الصحية تعتمد فقط على وثائق سعودية رسمية (مثل المركز الوطني لتعزيز الصحة النفسية ووزارة الصحة وهيئة الصحة العامة) بعد مراجعتها واعتمادها. وإذا ما توفر مصدر معتمد، وليف تقول هذا بصراحة." },
];

export default async function HelpPage() {
  const safety = await getSettings("safety");
  return (
    <>
      <PageHeader eyebrow="المساعدة والموارد" title="ما تحتاج تمر فيها لحالك" intro="هنا تلقى متى تطلب مساعدة مختص، وكيف توصل لها، وأرقام الطوارئ." />
      <div className="mx-auto max-w-4xl space-y-12 px-4 pb-16 sm:px-6">
        <section id="urgent" aria-labelledby="urgent-title" className="scroll-mt-24 rounded-[var(--radius-xl2)] bg-plum p-6 text-cream shadow-lift sm:p-8">
          <h2 id="urgent-title" className="flex items-center gap-2 text-2xl font-semibold">
            <LifeBuoy className="size-6 text-pink" aria-hidden /> المساعدة العاجلة
          </h2>
          <p className="mt-3 max-w-2xl text-cream/85">
            إذا كنت تفكر تأذي نفسك أو غيرك، أو حياتك أو حياة أحد في خطر الحين — اتصل فوراً، ولا تبقى لحالك.
          </p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {safety.resources.map((r) => (
              <li key={r.id}>
                <a href={`tel:${r.number}`} className="flex h-full items-start gap-3 rounded-2xl bg-cream/10 p-4 ring-1 ring-cream/15 transition hover:bg-cream/20">
                  <Phone className="mt-1 size-5 shrink-0 text-pink" aria-hidden />
                  <span>
                    <span className="ltr block text-3xl font-bold">{r.number}</span>
                    <span className="mt-1 block font-medium">{r.name}</span>
                    <span className="mt-1 block text-sm text-cream/75">{r.description}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <ul className="mt-6 space-y-1.5 text-cream/90">
            <li>• كلّم شخص تثق فيه يكون معك الحين.</li>
            <li>• إذا فيه شي ممكن تأذي فيه نفسك، ابعده عنك أو ابتعد عنه إذا كان هذا آمن.</li>
            <li>• روح لأقرب قسم طوارئ إذا تقدر.</li>
          </ul>
          <p className="mt-5 text-sm text-pink">تنبيه: المنصة لا تراقب المحادثات ولا تتصل بأي جهة تلقائياً.</p>
        </section>

        <section aria-labelledby="when">
          <h2 id="when" className="text-2xl font-semibold text-plum">متى أطلب مساعدة مختص؟</h2>
          <p className="mt-3 text-ink-soft">طلب المساعدة خطوة قوة، مو ضعف. فكّر تتواصل مع مختص إذا لاحظت إن:</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              "اللي تحس فيه مستمر لفترة طويلة ومأثر على يومك.",
              "صار صعب عليك تمارس شغلك أو علاقاتك أو نومك بشكل طبيعي.",
              "تحس إنك تتعامل مع مشاعرك بطرق ممكن تضرك.",
              "تحتاج أحد يفهم وضعك بعمق ويساعدك بخطة واضحة.",
            ].map((t) => (
              <li key={t} className="rounded-2xl bg-cream-light px-4 py-3 text-ink ring-1 ring-line/70">{t}</li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-taupe">هذه إرشادات عامة للتوعية وليست أداة تشخيص.</p>
        </section>

        <section aria-labelledby="how">
          <h2 id="how" className="text-2xl font-semibold text-plum">كيف أوصل للدعم المناسب؟</h2>
          <ul className="mt-4 space-y-3 text-ink">
            <li className="rounded-2xl bg-cream-light px-4 py-3 ring-1 ring-line/70">ابدأ بطبيب الرعاية الأولية أو المركز الصحي القريب منك، ويقدر يوجهك للمختص المناسب.</li>
            <li className="rounded-2xl bg-cream-light px-4 py-3 ring-1 ring-line/70">للاستشارات والتوجيه الصحي: وزارة الصحة <span className="ltr font-semibold">937</span>.</li>
            <li className="rounded-2xl bg-cream-light px-4 py-3 ring-1 ring-line/70">إذا جهة عملك توفر برنامج دعم للموظفين، تقدر تسأل عنه — وتذكّر إن محادثاتك هنا ما توصل لهم.</li>
          </ul>
          <h3 className="mt-6 font-semibold text-ink">جهات سعودية رسمية</h3>
          <ul className="mt-3 flex flex-wrap gap-2 text-sm">
            {[
              ["المركز الوطني لتعزيز الصحة النفسية", "https://ncmh.org.sa/"],
              ["وزارة الصحة", "https://www.moh.gov.sa/"],
              ["هيئة الصحة العامة — وقاية", "https://www.pha.gov.sa/"],
            ].map(([n, u]) => (
              <li key={u}>
                <a href={u} target="_blank" rel="noopener noreferrer" className="inline-block rounded-full bg-beige px-4 py-2 text-plum-deep hover:bg-pink/50">{n}</a>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="faq">
          <h2 id="faq" className="text-2xl font-semibold text-plum">أسئلة شائعة</h2>
          <div className="mt-4 space-y-2">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-2xl bg-cream-light px-5 py-4 ring-1 ring-line/70 open:ring-rose/50">
                <summary className="cursor-pointer list-none font-medium text-ink marker:hidden">
                  <span className="flex items-center justify-between gap-4">
                    {f.q}
                    <span className="text-rose transition group-open:rotate-45" aria-hidden>+</span>
                  </span>
                </summary>
                <p className="mt-3 text-ink-soft">{f.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-sm text-ink-soft">
            للمزيد عن حماية بياناتك: <Link href="/privacy" className="font-medium text-plum underline">الخصوصية</Link>
          </p>
        </section>
      </div>
    </>
  );
}
