import { AdminPage, Panel, Stat } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { getDb } from "@/lib/store/db";
import { cohort } from "@/lib/store/analytics";

export const metadata = { title: "التقييمات" };

export default async function FeedbackPage() {
  await requireAdmin("feedback:read");
  const db = await getDb();
  const rows = await db.query<{ feedback_category: string; n: number; avg: number }>(
    `select feedback_category, count(*)::int as n, avg(rating)::float as avg from feedback where created_at > now() - interval '90 days' group by 1 order by 2 desc`,
  );
  const n = rows.reduce((a, r) => a + r.n, 0);
  const avg = n ? rows.reduce((a, r) => a + r.avg * r.n, 0) / n : 0;
  const L: Record<string, string> = { helpful: "مفيد", not_helpful: "غير مفيد", general: "عام", tone: "الأسلوب", accuracy: "الدقة", safety: "السلامة", other: "أخرى" };
  return (
    <AdminPage title="التقييمات" intro="تقييمات مجمّعة لآخر ٩٠ يوماً. لا تحتوي على نصوص ولا تُربط بأي محادثة يمكن قراءتها.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Stat label="عدد التقييمات" value={cohort(n)} />
        <Stat label="متوسط التقييم" value={n >= 5 ? avg.toFixed(2) : "—"} />
      </div>
      <Panel title="حسب الفئة" className="mt-6">
        <ul className="space-y-1.5 text-sm">
          {rows.map((r) => <li key={r.feedback_category} className="flex justify-between"><span>{L[r.feedback_category] ?? r.feedback_category}</span><span className="text-plum">{cohort(r.n)}</span></li>)}
          {!rows.length && <li className="text-taupe">لا بيانات.</li>}
        </ul>
      </Panel>
    </AdminPage>
  );
}
