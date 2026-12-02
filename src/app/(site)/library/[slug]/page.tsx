import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Clock, ExternalLink, ShieldCheck } from "lucide-react";
import { RichText } from "@/components/chat/RichText";
import { getApprovedSources, getPublishedArticle } from "@/lib/store/content";
import { track } from "@/lib/store/analytics";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const a = await getPublishedArticle((await params).slug);
  return { title: a?.title ?? "مقالة", description: a?.description };
}

const fmt = (d: Date | null) => (d ? new Date(d).toLocaleDateString("ar-SA-u-ca-gregory", { year: "numeric", month: "long", day: "numeric" }) : "—");

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) notFound();
  const a = await getPublishedArticle(slug);
  if (!a) notFound();
  const sources = await getApprovedSources(a.source_ids);
  await track("article_view", 1, a.category_slug ?? "");

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 md:py-14">
      <Link href="/library" className="inline-flex items-center gap-1.5 text-sm text-plum hover:underline">
        <ArrowRight className="size-4" aria-hidden /> مكتبة الوعي
      </Link>
      <p className="mt-6 w-fit rounded-full bg-beige px-3 py-1 text-xs font-medium text-plum-deep">{a.category_name}</p>
      <h1 className="mt-4 text-3xl font-bold leading-tight text-plum sm:text-4xl">{a.title}</h1>
      <p className="mt-4 text-lg text-ink-soft">{a.description}</p>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-taupe">
        <span className="inline-flex items-center gap-1"><Clock className="size-4" aria-hidden /> {a.reading_minutes} دقائق قراءة</span>
        <span className="inline-flex items-center gap-1"><ShieldCheck className="size-4" aria-hidden /> رُوجعت في {fmt(a.reviewed_at)}</span>
      </p>
      <div className="prose-ar mt-8 text-[1.05rem] leading-[1.95] text-ink">
        <RichText text={a.body} />
      </div>
      <section aria-labelledby="refs" className="mt-12 rounded-[var(--radius-xl2)] bg-beige/70 p-6">
        <h2 id="refs" className="font-semibold text-plum">المصادر الرسمية</h2>
        {sources.length === 0 ? (
          <p className="mt-2 text-sm text-ink-soft">لا توجد مصادر معتمدة مرتبطة حالياً.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {sources.map((s) => (
              <li key={s.id}>
                <a href={s.official_url} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-2 text-sm">
                  <ExternalLink className="mt-1 size-3.5 shrink-0 text-taupe" aria-hidden />
                  <span>
                    <span className="font-medium text-ink group-hover:text-plum group-hover:underline">{s.title}</span>
                    <span className="block text-xs text-ink-soft">{s.publisher} · آخر مراجعة {fmt(s.last_reviewed_at)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-taupe">هذا المحتوى للتوعية العامة ولا يغني عن استشارة مختص.</p>
      </section>
    </article>
  );
}
