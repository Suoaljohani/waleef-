import Link from "next/link";
import { AdminPage, Panel, Stat } from "@/components/admin/ui";
import { can, requireAdmin } from "@/lib/admin/auth";
import { getDb } from "@/lib/store/db";
import { cohort, summary } from "@/lib/store/analytics";
import { aiConfigured, config, embeddingsEnabled } from "@/lib/config";

export default async function Overview({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const admin = await requireAdmin("overview");
  const { denied } = await searchParams;
  const db = await getDb();
  const [src] = await db.query<{ approved: number; pending: number; chunks: number }>(
    `select count(*) filter (where approval_status='approved')::int as approved,
            count(*) filter (where approval_status='pending_review')::int as pending,
            (select count(*)::int from knowledge_chunks) as chunks from knowledge_sources`,
  );
  const [art] = await db.query<{ published: number; review: number }>(
    `select count(*) filter (where is_published)::int as published, count(*) filter (where approval_status='in_review')::int as review from articles`,
  );
  const showAnalytics = can(admin.roles, "analytics:read");
  const m = showAnalytics ? await summary(7) : [];
  const total = (metric: string) => m.filter((r) => r.metric === metric).reduce((a, r) => a + r.value, 0);

  return (
    <AdminPage title={`أهلاً ${admin.display_name}`} intro="نظرة سريعة على حالة المنصة. لا توجد في هذه اللوحة أي أداة لقراءة محادثات المستخدمين.">
      {denied && <p role="alert" className="mb-4 rounded-xl bg-pink/30 px-4 py-2 text-sm text-plum-deep">لا تملك صلاحية الوصول لهذا القسم.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="مصادر معتمدة" value={src.approved} hint={`${src.chunks} مقطع مفهرس`} />
        <Stat label="مصادر بانتظار المراجعة" value={src.pending} />
        <Stat label="مقالات منشورة" value={art.published} hint={`${art.review} قيد المراجعة`} />
        {showAnalytics ? <Stat label="جلسات (٧ أيام)" value={cohort(total("sessions_started"))} /> : <Stat label="—" value="—" />}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel title="حالة الخدمات">
          <ul className="space-y-2 text-sm">
            <li className="flex justify-between"><span>مزوّد الذكاء الاصطناعي</span><span className={aiConfigured() ? "text-plum" : "text-rose-deep"}>{aiConfigured() ? `${config.ai.provider} · مهيأ` : "غير مهيأ"}</span></li>
            <li className="flex justify-between"><span>النموذج الافتراضي (env)</span><span className="ltr">{config.ai.model}</span></li>
            <li className="flex justify-between"><span>الاسترجاع</span><span>{embeddingsEnabled() ? "تضمينات متجهية (pgvector)" : "بحث نصّي عربي (بدون تضمينات)"}</span></li>
            <li className="flex justify-between"><span>قاعدة البيانات</span><span>{config.db.url ? "PostgreSQL" : "PGlite محلية (للتطوير فقط)"}</span></li>
            {showAnalytics && <li className="flex justify-between"><span>أخطاء المزوّد (٧ أيام)</span><span>{cohort(total("api_error"))}</span></li>}
          </ul>
        </Panel>
        <Panel title="مهام سريعة">
          <ul className="space-y-2 text-sm">
            {can(admin.roles, "knowledge:upload") && <li><Link className="text-plum hover:underline" href="/admin/sources">رفع وثيقة رسمية جديدة ←</Link></li>}
            {can(admin.roles, "knowledge:review") && src.pending > 0 && <li><Link className="text-plum hover:underline" href="/admin/sources?status=pending_review">مراجعة {src.pending} مصدر ←</Link></li>}
            {can(admin.roles, "content:write") && <li><Link className="text-plum hover:underline" href="/admin/articles/new">كتابة مقالة ←</Link></li>}
            {can(admin.roles, "safety:config") && <li><Link className="text-plum hover:underline" href="/admin/safety">التحقق من أرقام الطوارئ قبل الإطلاق ←</Link></li>}
          </ul>
        </Panel>
      </div>
    </AdminPage>
  );
}
