import { AdminPage, Panel, Stat } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { cohort, daily, summary } from "@/lib/store/analytics";
import { config } from "@/lib/config";
import { getDb } from "@/lib/store/db";

export const metadata = { title: "التحليلات المجمّعة" };

const LABELS: Record<string, string> = {
  vent: "فضفضة", understand: "فهم المشاعر", practical: "خطوات عملية", info: "معلومة", unclear: "غير واضح",
  elevated: "ضيق شديد", high: "عالٍ", critical: "حرج", hit: "وُجد مصدر", miss: "لا مصدر",
};

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin("analytics:read");
  const days = [7, 30, 90].includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 30;
  const rows = await summary(days);
  const total = (m: string) => rows.filter((r) => r.metric === m).reduce((a, r) => a + r.value, 0);
  const dims = (m: string) => rows.filter((r) => r.metric === m).sort((a, b) => b.value - a.value);
  const series = await daily("messages_user", days);
  const max = Math.max(1, ...series.map((s) => s.value));
  const db = await getDb();
  const cats = await db.query<{ slug: string; name: string }>(`select slug, name from article_categories`);
  const catName = Object.fromEntries(cats.map((c) => [c.slug, c.name]));

  const Breakdown = ({ metric, title }: { metric: string; title: string }) => (
    <Panel title={title}>
      {dims(metric).length === 0 ? <p className="text-sm text-taupe">لا بيانات.</p> : (
        <ul className="space-y-1.5 text-sm">
          {dims(metric).map((d) => (
            <li key={d.dimension} className="flex justify-between"><span>{LABELS[d.dimension] ?? catName[d.dimension] ?? d.dimension}</span><span className="font-medium text-plum">{cohort(d.value)}</span></li>
          ))}
        </ul>
      )}
    </Panel>
  );

  return (
    <AdminPage title="التحليلات المجمّعة" intro={`أرقام إجمالية فقط بدون أي محتوى أو معرّفات. القيم الأقل من ${config.analyticsMinCohort} تُخفى لحماية الأفراد.`}
      actions={<nav className="flex gap-1 text-sm">{[7, 30, 90].map((d) => <a key={d} href={`?days=${d}`} className={`rounded-full px-3 py-1 ${d === days ? "bg-plum text-cream" : "bg-cream-light ring-1 ring-line"}`}>{d} يوم</a>)}</nav>}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="جلسات جديدة" value={cohort(total("sessions_started"))} />
        <Stat label="رسائل المستخدمين" value={cohort(total("messages_user"))} />
        <Stat label="tokens (دخل / خرج)" value={`${total("tokens_prompt").toLocaleString("en")} / ${total("tokens_completion").toLocaleString("en")}`} />
        <Stat label="أخطاء المزوّد" value={cohort(total("api_error"))} hint={`${cohort(total("citation_removed"))} استشهاد غير صالح أُزيل`} />
      </div>
      <Panel title="الرسائل اليومية" className="mt-6">
        {series.length === 0 ? <p className="text-sm text-taupe">لا بيانات.</p> : (
          <div className="flex h-40 items-end gap-1" role="img" aria-label="رسم الرسائل اليومية">
            {series.map((s) => (
              <div key={s.day} className="group relative flex-1">
                <div className="rounded-t bg-rose/80 transition group-hover:bg-plum" style={{ height: `${(s.value / max) * 150}px` }} />
                <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 rounded bg-ink px-1.5 text-xs text-cream group-hover:block">{cohort(s.value)}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>
      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Breakdown metric="intent" title="نوع الاحتياج" />
        <Breakdown metric="safety_escalation" title="مؤشرات السلامة" />
        <Breakdown metric="retrieval" title="الاسترجاع من المصادر" />
        <Breakdown metric="article_view" title="مشاهدات المقالات حسب التصنيف" />
        <Breakdown metric="feedback" title="التقييمات (١–٥)" />
        <Breakdown metric="api_error" title="أنواع أخطاء المزوّد" />
      </div>
    </AdminPage>
  );
}
