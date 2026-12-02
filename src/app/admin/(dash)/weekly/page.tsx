import { AdminPage, Panel, StatusBadge } from "@/components/admin/ui";
import { ActionForm, Field, Submit, inputCls } from "@/components/admin/ActionForm";
import { can, requireAdmin } from "@/lib/admin/auth";
import { getDb } from "@/lib/store/db";
import type { WeeklyTopic } from "@/lib/store/content";
import { saveWeeklyAction } from "../../actions";

export const metadata = { title: "موضوع الأسبوع" };

export default async function WeeklyPage() {
  const admin = await requireAdmin("weekly:write");
  const db = await getDb();
  const [topics, articles] = await Promise.all([
    db.query<WeeklyTopic>(`select * from weekly_topics order by week_start desc`),
    db.query<{ id: string; title: string }>(`select id, title from articles where is_published order by title`),
  ]);
  const publish = can(admin.roles, "content:publish");
  const Form = ({ t }: { t?: WeeklyTopic }) => (
    <ActionForm action={saveWeeklyAction} className="space-y-3">
      {t && <input type="hidden" name="id" value={t.id} />}
      <input type="hidden" name="step" value="save" />
      <Field label="العنوان"><input name="title" required defaultValue={t?.title} className={inputCls} /></Field>
      <Field label="الملخص"><textarea name="summary" required rows={3} defaultValue={t?.summary} className={inputCls} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="بداية الأسبوع"><input type="date" name="week_start" required defaultValue={t ? new Date(t.week_start).toISOString().slice(0, 10) : ""} className={inputCls} /></Field>
        <Field label="مقالة مرتبطة (منشورة)">
          <select name="article_id" defaultValue={t?.article_id ?? ""} className={inputCls}>
            <option value="">—</option>
            {articles.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
          </select>
        </Field>
      </div>
      <Submit variant={t ? "ghost" : "primary"}>{t ? "حفظ (يعود مسودة)" : "إضافة"}</Submit>
    </ActionForm>
  );
  return (
    <AdminPage title="موضوع الأسبوع" intro="يظهر في الصفحة الرئيسية بعد اعتماده ونشره. يُفضّل ربطه بمقالة منشورة مبنية على مصدر رسمي.">
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {topics.length === 0 && <Panel><p className="text-sm text-ink-soft">لا توجد مواضيع بعد.</p></Panel>}
          {topics.map((t) => (
            <Panel key={t.id}>
              <div className="mb-3 flex gap-1"><StatusBadge status={t.approval_status} />{t.is_published && <StatusBadge status="published" />}</div>
              <Form t={t} />
              {publish && (
                <ActionForm action={saveWeeklyAction} className="mt-3 flex gap-2 border-t border-line/60 pt-3">
                  <input type="hidden" name="id" value={t.id} />
                  {t.approval_status !== "approved" && <Submit name="step" value="approve" variant="ghost">اعتماد</Submit>}
                  {t.approval_status === "approved" && !t.is_published && <Submit name="step" value="publish">نشر</Submit>}
                  {t.is_published && <Submit name="step" value="unpublish" variant="ghost">إلغاء النشر</Submit>}
                </ActionForm>
              )}
            </Panel>
          ))}
        </div>
        <Panel title="موضوع جديد"><Form /></Panel>
      </div>
    </AdminPage>
  );
}
