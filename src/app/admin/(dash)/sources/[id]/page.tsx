import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPage, Panel, StatusBadge, fmtDate } from "@/components/admin/ui";
import { ActionForm, Field, Submit, inputCls } from "@/components/admin/ActionForm";
import { can, requireAdmin } from "@/lib/admin/auth";
import { getDb } from "@/lib/store/db";
import { isUuid } from "@/lib/crypto";
import { rebuildSourceAction, reviewSourceAction, updateExtractedTextAction, updateSourceMetaAction } from "../../../actions";
import type { KnowledgeSource } from "@/lib/rag/knowledge";

export const metadata = { title: "مراجعة مصدر" };

export default async function SourceDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const admin = await requireAdmin("knowledge:read");
  const { id } = await params;
  const { page } = await searchParams;
  if (!isUuid(id)) notFound();
  const db = await getDb();
  const rows = await db.query<KnowledgeSource & { extracted_pages: { page: number; text: string }[]; reviewer_name: string | null }>(
    `select s.*, u.display_name as reviewer_name from knowledge_sources s left join admin_users u on u.id = s.reviewer_id where s.id = $1`,
    [id],
  );
  const s = rows[0];
  if (!s) notFound();
  const chunks = await db.query<{ chunk_index: number; page_number: number; section_title: string | null; chunk_text: string; has_vec: boolean }>(
    `select chunk_index, page_number, section_title, chunk_text, embedding is not null as has_vec from knowledge_chunks where source_id=$1 order by chunk_index limit 30`,
    [id],
  );
  const pages = s.extracted_pages;
  const current = Math.min(Math.max(1, Number(page) || 1), Math.max(1, pages.length));
  const p = pages.find((x) => x.page === current);
  const canReview = can(admin.roles, "knowledge:review");
  const canEdit = can(admin.roles, "knowledge:upload");
  const pubDate = s.publication_date ? new Date(s.publication_date).toISOString().slice(0, 10) : "";

  return (
    <AdminPage
      title={s.title}
      intro={`${s.publisher} · نسخة ${s.version}`}
      actions={<div className="flex items-center gap-3"><StatusBadge status={s.approval_status} /><Link href="/admin/sources" className="text-sm text-plum hover:underline">كل المصادر</Link></div>}
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Panel title={`النص المستخرج — صفحة ${current} من ${pages.length}`}>
            <nav className="mb-3 flex flex-wrap gap-1 text-xs" aria-label="الصفحات">
              {pages.map((x) => (
                <Link key={x.page} href={`?page=${x.page}`} className={`rounded-lg px-2 py-1 ${x.page === current ? "bg-plum text-cream" : "bg-beige"}`}>{x.page}</Link>
              ))}
            </nav>
            {canReview ? (
              <ActionForm action={updateExtractedTextAction}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="page" value={current} />
                <textarea key={current} name="text" defaultValue={p?.text ?? ""} rows={18} dir="auto" className={`${inputCls} leading-loose`} />
                <div className="mt-2 flex items-center gap-3">
                  <Submit variant="ghost">حفظ تصحيح الصفحة</Submit>
                  <span className="text-xs text-taupe">تصحيح أخطاء الاستخراج فقط — لا تضف محتوى غير موجود في الوثيقة الأصلية.</span>
                </div>
              </ActionForm>
            ) : (
              <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap rounded-xl bg-cream p-4 text-sm leading-loose">{p?.text}</pre>
            )}
          </Panel>

          <Panel title={`المقاطع المفهرسة (${chunks.length}${chunks.length === 30 ? "+" : ""})`}>
            {chunks.length === 0 ? (
              <p className="text-sm text-ink-soft">لا توجد مقاطع. المقاطع تُنشأ فقط عند اعتماد المصدر.</p>
            ) : (
              <ol className="space-y-3 text-sm">
                {chunks.map((c) => (
                  <li key={c.chunk_index} className="rounded-xl bg-cream p-3">
                    <p className="mb-1 text-xs text-taupe">#{c.chunk_index} · صفحة {c.page_number}{c.section_title ? ` · ${c.section_title}` : ""} · {c.has_vec ? "تضمين متجهي" : "نصّي"}</p>
                    <p className="line-clamp-4">{c.chunk_text}</p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          {canReview && (
            <Panel title="قرار المراجعة">
              <ActionForm action={reviewSourceAction} className="space-y-3">
                <input type="hidden" name="id" value={s.id} />
                <Field label="ملاحظات المراجع (اختياري)"><textarea name="notes" defaultValue={s.review_notes ?? ""} rows={3} className={inputCls} /></Field>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" name="confirm" className="mt-1 accent-[#6D405B]" />
                  <span>أؤكد أنني راجعت النص المستخرج، وأن الوثيقة صادرة عن جهة سعودية رسمية، وأن الرابط يشير لمصدرها الرسمي.</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  <Submit name="decision" value="approved">اعتماد</Submit>
                  <Submit name="decision" value="rejected" variant="danger">رفض</Submit>
                  {s.approval_status === "approved" && <Submit name="decision" value="deactivated" variant="ghost" confirm="إيقاف المصدر سيزيله من الاسترجاع فوراً. متابعة؟">إيقاف (قديم)</Submit>}
                  {s.approval_status !== "pending_review" && <Submit name="decision" value="pending_review" variant="ghost">إعادة للمراجعة</Submit>}
                </div>
              </ActionForm>
              {s.approval_status === "approved" && (
                <ActionForm action={rebuildSourceAction} className="mt-4 border-t border-line/60 pt-4">
                  <input type="hidden" name="id" value={s.id} />
                  <Submit variant="ghost">إعادة بناء المقاطع والتضمينات</Submit>
                </ActionForm>
              )}
              <p className="mt-4 text-xs text-taupe">آخر مراجعة: {fmtDate(s.last_reviewed_at)}{s.reviewer_name ? ` · ${s.reviewer_name}` : ""}</p>
            </Panel>
          )}
          <Panel title="البيانات الوصفية">
            {canEdit ? (
              <ActionForm action={updateSourceMetaAction} className="space-y-3">
                <input type="hidden" name="id" value={s.id} />
                <Field label="العنوان"><input name="title" defaultValue={s.title} className={inputCls} /></Field>
                <Field label="الجهة"><input name="publisher" defaultValue={s.publisher} className={inputCls} /></Field>
                <Field label="الرابط الرسمي"><input name="official_url" defaultValue={s.official_url} dir="ltr" className={inputCls} /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="النوع"><input name="document_type" defaultValue={s.document_type} className={inputCls} /></Field>
                  <Field label="اللغة"><select name="language" defaultValue={s.language} className={inputCls}><option value="ar">العربية</option><option value="en">English</option></select></Field>
                  <Field label="تاريخ النشر"><input name="publication_date" type="date" defaultValue={pubDate} className={inputCls} /></Field>
                  <Field label="النسخة"><input name="version" defaultValue={s.version} className={inputCls} /></Field>
                </div>
                <Submit variant="ghost">حفظ البيانات</Submit>
                <p className="text-xs text-taupe">تعديل مصدر معتمد يعيده للمراجعة ويوقف استخدامه حتى يُعتمد مجدداً.</p>
              </ActionForm>
            ) : (
              <dl className="space-y-1 text-sm"><dt className="text-taupe">الرابط</dt><dd className="ltr break-all">{s.official_url}</dd></dl>
            )}
          </Panel>
        </div>
      </div>
    </AdminPage>
  );
}
