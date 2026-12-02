import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BookOpenCheck, Clock } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { listCategories, listPublishedArticles } from "@/lib/store/content";

export const metadata: Metadata = { title: "مكتبة الوعي" };
export const dynamic = "force-dynamic";

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const [categories, articles] = await Promise.all([listCategories(), listPublishedArticles(c)]);
  const active = categories.find((x) => x.slug === c);

  return (
    <>
      <PageHeader
        eyebrow="مكتبة الوعي"
        title="نفهم أنفسنا بهدوء"
        intro="محتوى مبسّط عن المشاعر والضغط والتوازن. كل مقالة هنا مبنية على مصادر سعودية رسمية، ومراجَعة قبل النشر."
      />
      <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <nav aria-label="تصنيفات المكتبة" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
          <Link href="/library" aria-current={!c ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${!c ? "bg-plum text-cream" : "bg-cream-light text-ink ring-1 ring-line hover:ring-rose"}`}>
            الكل
          </Link>
          {categories.map((cat) => (
            <Link key={cat.slug} href={`/library?c=${cat.slug}`} aria-current={c === cat.slug ? "page" : undefined}
              className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${c === cat.slug ? "bg-plum text-cream" : "bg-cream-light text-ink ring-1 ring-line hover:ring-rose"}`}>
              {cat.name}
            </Link>
          ))}
        </nav>
        {active && <p className="mt-4 text-ink-soft">{active.description}</p>}

        {articles.length === 0 ? (
          <div className="mt-10 rounded-[var(--radius-xl2)] border border-dashed border-taupe/50 bg-cream-light/70 px-6 py-14 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-beige text-plum">
              <BookOpenCheck className="size-7" aria-hidden />
            </span>
            <h2 className="mt-5 text-xl font-semibold text-ink">المكتبة قيد الإعداد بعناية</h2>
            <p className="mx-auto mt-2 max-w-lg text-ink-soft">
              ما ننشر أي مقالة قبل ما تُبنى على مصدر سعودي رسمي ويراجعها مختص. {active ? `ما فيه مقالات منشورة في «${active.name}» حالياً.` : "ما فيه مقالات منشورة حالياً."}
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/tools" className="rounded-full bg-rose px-5 py-2.5 font-semibold text-ink hover:bg-rose-deep hover:text-cream">جرّب أدواتي</Link>
              <Link href="/chat" className="rounded-full border border-plum/30 px-5 py-2.5 text-plum hover:bg-beige">تكلّم مع وليف</Link>
            </div>
          </div>
        ) : (
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((a) => (
              <li key={a.id}>
                <Link href={`/library/${a.slug}`} className="group flex h-full flex-col rounded-[var(--radius-xl2)] border border-line/70 bg-cream-light p-6 shadow-soft transition hover:-translate-y-0.5 hover:border-rose/60 hover:shadow-lift">
                  <span className="w-fit rounded-full bg-beige px-3 py-1 text-xs font-medium text-plum-deep">{a.category_name}</span>
                  <h2 className="mt-4 text-lg font-semibold leading-snug text-ink">{a.title}</h2>
                  <p className="mt-2 flex-1 text-sm text-ink-soft">{a.description}</p>
                  <span className="mt-5 flex items-center justify-between text-xs text-taupe">
                    <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden /> {a.reading_minutes} دقائق قراءة</span>
                    <ArrowLeft className="size-4 text-plum transition group-hover:-translate-x-1" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
