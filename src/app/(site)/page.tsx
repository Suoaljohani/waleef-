import Link from "next/link";
import { ArrowLeft, BookOpen, EyeOff, HeartHandshake, MessageCircleHeart, ShieldCheck, Sparkles, UserX } from "lucide-react";
import { currentWeeklyTopic } from "@/lib/store/content";

export const dynamic = "force-dynamic";

function HeroArt() {
  // Abstract "held space": concentric soft vessels + the person (dot). Decorative only.
  return (
    <svg viewBox="0 0 420 420" className="h-full w-full" aria-hidden>
      <circle cx="210" cy="210" r="196" fill="#EAD9D5" />
      <circle cx="210" cy="210" r="196" fill="none" stroke="#A88C78" strokeOpacity="0.25" strokeDasharray="2 8" />
      <path d="M78 168c0 112 62 178 132 178s132-66 132-178" fill="none" stroke="#6D405B" strokeWidth="14" strokeLinecap="round" />
      <path d="M128 190c0 70 38 112 82 112s82-42 82-112" fill="none" stroke="#C77F91" strokeWidth="11" strokeLinecap="round" />
      <path d="M170 208c0 34 18 54 40 54s40-20 40-54" fill="none" stroke="#E6AEB8" strokeWidth="8" strokeLinecap="round" />
      <g className="origin-center animate-breathe" style={{ transformOrigin: "210px 132px" }}>
        <circle cx="210" cy="132" r="30" fill="#E6AEB8" />
        <circle cx="210" cy="132" r="30" fill="none" stroke="#C77F91" strokeWidth="3" />
      </g>
      <circle cx="96" cy="96" r="6" fill="#A88C78" fillOpacity="0.5" />
      <circle cx="334" cy="84" r="4" fill="#C77F91" fillOpacity="0.6" />
      <circle cx="356" cy="300" r="7" fill="#6D405B" fillOpacity="0.18" />
    </svg>
  );
}

const PILLARS = [
  {
    icon: MessageCircleHeart,
    title: "وليف تسمعك",
    body: "رفيقة رقمية تتكلم بلهجتنا، تسمع قبل ما تنصح، وتساعدك ترتب اللي بداخلك خطوة خطوة.",
    href: "/chat",
    cta: "ابدأ محادثتك",
  },
  {
    icon: BookOpen,
    title: "مكتبة الوعي",
    body: "محتوى مبسّط عن المشاعر والضغط والتوازن، مبني على مصادر سعودية رسمية معتمدة ومراجَعة.",
    href: "/library",
    cta: "تصفّح المكتبة",
  },
  {
    icon: Sparkles,
    title: "أدواتي",
    body: "تمارين خفيفة للوعي الذاتي: تنفّس موجّه، تأمل في المزاج، ودفتر خاص يبقى على جهازك فقط.",
    href: "/tools",
    cta: "جرّب أداة",
  },
];

const PROMISES = [
  { icon: UserX, title: "بدون تسجيل", body: "لا اسم، لا إيميل، لا رقم جوال، ولا رقم وظيفي." },
  { icon: EyeOff, title: "محادثتك لك", body: "لا يطّلع عليها أحد — لا جهة عمل ولا إدارة المنصة." },
  { icon: ShieldCheck, title: "تحذفها متى ما تبي", body: "زر واحد ينهي الجلسة ويمسح المحادثة نهائياً." },
];

export default async function Home() {
  const weekly = await currentWeeklyTopic().catch(() => null);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-10 pb-16 sm:px-6 md:grid-cols-[1.15fr_1fr] md:pt-20 md:pb-24">
          <div className="animate-rise">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-beige px-3.5 py-1.5 text-sm text-plum-deep">
              <span className="size-1.5 rounded-full bg-rose" aria-hidden />
              مو لازم تكون بخير طول الوقت
            </p>
            <h1 className="text-[2.6rem] leading-[1.15] font-bold tracking-tight text-plum sm:text-6xl">مساحة تفهمك</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft sm:text-xl">
              أحياناً ما نحتاج حلول كثيرة، نحتاج أحد يسمعنا ويساعدنا نفهم اللي بداخلنا.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/chat"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-rose px-7 py-3.5 text-base font-semibold text-ink shadow-soft transition hover:bg-rose-deep hover:text-cream-light"
              >
                ابدأ محادثتك
                <ArrowLeft className="size-4 transition group-hover:-translate-x-1" aria-hidden />
              </Link>
              <Link
                href="/library"
                className="inline-flex items-center justify-center rounded-full border border-plum/30 px-7 py-3.5 text-base font-medium text-plum transition hover:border-plum hover:bg-beige/60"
              >
                اكتشف مساحة الوعي
              </Link>
            </div>
            <p className="mt-5 text-sm text-taupe">بدون تسجيل · تقدر تبدأ الحين · <Link href="/privacy" className="underline decoration-dotted underline-offset-4 hover:text-plum">كيف نحمي خصوصيتك</Link></p>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-[380px] animate-fade md:max-w-[440px]">
            <HeroArt />
          </div>
        </div>
      </section>

      {/* Waleef intro */}
      <section className="bg-plum text-cream">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 md:grid-cols-[auto_1fr] md:items-center">
          <div className="grid size-20 place-items-center rounded-[1.6rem] bg-cream/10 ring-1 ring-cream/15">
            <HeartHandshake className="size-9 text-pink" aria-hidden />
          </div>
          <div>
            <h2 className="text-2xl font-semibold sm:text-3xl">تعرّف على وليف</h2>
            <p className="mt-3 max-w-3xl text-lg leading-relaxed text-cream/85">
              «الوليف» هو الرفيق القريب اللي ترتاح له. وليف رفيقتك الرقمية في المساحة: تسمعك بهدوء، تساعدك تسمّي مشاعرك وتفهمها، وتشاركك معلومات من مصادر سعودية رسمية — وإذا احتجت مختص، تدلّك عليه بوضوح.
            </p>
            <p className="mt-3 text-sm text-pink">وليف ذكاء اصطناعي، وليست طبيبة أو معالجة، ولا تشخّص ولا تصف أدوية.</p>
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-semibold text-plum sm:text-3xl">وش تلقى في المساحة؟</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {PILLARS.map((p, i) => (
            <Link
              key={p.href}
              href={p.href}
              className="group flex flex-col rounded-[var(--radius-xl2)] border border-line/70 bg-cream-light p-6 shadow-soft transition duration-300 hover:-translate-y-0.5 hover:border-rose/60 hover:shadow-lift"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <span className="grid size-12 place-items-center rounded-2xl bg-beige text-plum">
                <p.icon className="size-6" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-semibold text-ink">{p.title}</h3>
              <p className="mt-2 flex-1 text-ink-soft">{p.body}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-plum">
                {p.cta}
                <ArrowLeft className="size-4 transition group-hover:-translate-x-1" aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Weekly topic */}
      {weekly && (
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="rounded-[var(--radius-xl2)] bg-pink/35 p-7 ring-1 ring-rose/30 sm:p-10">
            <p className="text-sm font-semibold text-plum">موضوع الأسبوع</p>
            <h2 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">{weekly.title}</h2>
            <p className="mt-3 max-w-3xl text-lg text-ink-soft">{weekly.summary}</p>
            {weekly.article_slug && (
              <Link href={`/library/${weekly.article_slug}`} className="mt-5 inline-flex items-center gap-1.5 font-semibold text-plum hover:underline">
                اقرأ المزيد <ArrowLeft className="size-4" aria-hidden />
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Privacy promises */}
      <section className="border-y border-line/60 bg-beige/60">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="text-2xl font-semibold text-plum sm:text-3xl">خصوصيتك قبل أي شي</h2>
          <ul className="mt-8 grid gap-6 sm:grid-cols-3">
            {PROMISES.map((p) => (
              <li key={p.title} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-cream-light text-plum ring-1 ring-line">
                  <p.icon className="size-5" aria-hidden />
                </span>
                <div>
                  <h3 className="font-semibold text-ink">{p.title}</h3>
                  <p className="mt-1 text-sm text-ink-soft">{p.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Closing */}
      <section className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <p className="text-2xl leading-relaxed font-medium text-plum sm:text-3xl">«خذ راحتك، تقدر تتكلم عن اللي يشغلك بدون أحكام أو استعجال.»</p>
        <Link href="/chat" className="mt-8 inline-flex items-center gap-2 rounded-full bg-plum px-7 py-3.5 font-semibold text-cream transition hover:bg-plum-deep">
          تكلّم مع وليف <ArrowLeft className="size-4" aria-hidden />
        </Link>
      </section>
    </>
  );
}
