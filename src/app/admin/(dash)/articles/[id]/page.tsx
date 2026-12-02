import { notFound } from "next/navigation";
import { AdminPage, Panel, StatusBadge } from "@/components/admin/ui";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { ArticleEditor } from "@/components/admin/ArticleEditor";
import { RichText } from "@/components/chat/RichText";
import { can, requireAdmin } from "@/lib/admin/auth";
import { getDb } from "@/lib/store/db";
import { isUuid } from "@/lib/crypto";
import { listCategories, type Article } from "@/lib/store/content";
import { articleWorkflowAction } from "../../../actions";

export default async function ArticleEdit({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const db = await getDb();
  const [categories, sources] = await Promise.all([
    listCategories(),
    db.query<{ id: string; title: string; publisher: string }>(`select id, title, publisher from knowledge_sources where approval_status='approved' order by title`),
  ]);

  if (id === "new") {
    if (!can(admin.roles, "content:write")) notFound();
    return (
      <AdminPage title="مقالة جديدة">
        <Panel><ArticleEditor categories={categories} sources={sources} /></Panel>
      </AdminPage>
    );
  }
  if (!isUuid(id)) notFound();
  const rows = await db.query<Article>(`select * from articles where id=$1`, [id]);
  const a = rows[0];
  if (!a) notFound();
  const write = can(admin.roles, "content:write");
  const publish = can(admin.roles, "content:publish");

  return (
    <AdminPage title={a.title} actions={<div className="flex gap-1"><StatusBadge status={a.approval_status} />{a.is_published && <StatusBadge status="published" />}</div>}>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="التحرير">{write ? <ArticleEditor article={a} categories={categories} sources={sources} /> : <p className="text-sm text-ink-soft">لا تملك صلاحية التحرير.</p>}</Panel>
        <div className="space-y-6">
          <Panel title="سير العمل">
            <ActionForm action={articleWorkflowAction} className="flex flex-wrap gap-2">
              <input type="hidden" name="id" value={a.id} />
              {write && a.approval_status === "draft" && <Submit name="step" value="submit">إرسال للمراجعة</Submit>}
              {publish && a.approval_status !== "approved" && <Submit name="step" value="approve">اعتماد</Submit>}
              {publish && a.approval_status !== "rejected" && <Submit name="step" value="reject" variant="danger">رفض</Submit>}
              {publish && a.approval_status === "approved" && !a.is_published && <Submit name="step" value="publish">نشر</Submit>}
              {publish && a.is_published && <Submit name="step" value="unpublish" variant="ghost">إلغاء النشر</Submit>}
            </ActionForm>
          </Panel>
          <Panel title="معاينة">
            <article className="prose-ar">
              <h2 className="!mt-0 text-xl font-bold text-plum">{a.title}</h2>
              <p className="text-ink-soft">{a.description}</p>
              <RichText text={a.body} />
            </article>
          </Panel>
        </div>
      </div>
    </AdminPage>
  );
}
