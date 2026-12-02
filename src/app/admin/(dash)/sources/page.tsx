import Link from "next/link";
import { AdminPage, Panel, StatusBadge, fmtDate } from "@/components/admin/ui";
import { ActionForm, Field, Submit, inputCls } from "@/components/admin/ActionForm";
import { can, requireAdmin } from "@/lib/admin/auth";
import { getDb } from "@/lib/store/db";
import { uploadSourceAction } from "../../actions";
import type { KnowledgeSource } from "@/lib/rag/knowledge";

export const metadata = { title: "مصادر المعرفة" };

export default async function SourcesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const admin = await requireAdmin("knowledge:read");
  const { status } = await searchParams;
  const db = await getDb();
  const sources = await db.query<KnowledgeSource>(
    `select s.id, s.title, s.publisher, s.official_url, s.approval_status, s.version, s.last_reviewed_at, s.created_at,
            jsonb_array_length(s.extracted_pages) as page_count, (select count(*)::int from knowledge_chunks k where k.source_id = s.id) as chunk_count
       from knowledge_sources s where ($1::text is null or s.approval_status = $1) order by s.created_at desc`,
    [status ?? null],
  );

  return (
    <AdminPage title="مصادر المعرفة" intro="وثائق سعودية رسمية فقط. لا يستخدم الذكاء الاصطناعي أي وثيقة قبل مراجعتها واعتمادها من مراجع مخوّل.">
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {[["", "الكل"], ["pending_review", "بانتظار المراجعة"], ["approved", "معتمد"], ["rejected", "مرفوض"], ["deactivated", "موقوف"]].map(([k, l]) => (
          <Link key={k} href={k ? `/admin/sources?status=${k}` : "/admin/sources"} className={`rounded-full px-3 py-1.5 ${(status ?? "") === k ? "bg-plum text-cream" : "bg-cream-light ring-1 ring-line"}`}>{l}</Link>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Panel>
          {sources.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-soft">لا توجد مصادر بعد. قاعدة المعرفة فارغة، والمساعد سيصرّح بعدم توفر مصادر معتمدة.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-start text-xs text-taupe">
                  <tr><th className="py-2 text-start">العنوان</th><th className="text-start">الجهة</th><th className="text-start">الحالة</th><th className="text-start">صفحات/مقاطع</th><th className="text-start">آخر مراجعة</th></tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {sources.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3"><Link href={`/admin/sources/${s.id}`} className="font-medium text-plum hover:underline">{s.title}</Link><span className="block text-xs text-taupe">نسخة {s.version}</span></td>
                      <td>{s.publisher}</td>
                      <td><StatusBadge status={s.approval_status} /></td>
                      <td className="ltr text-end">{s.page_count} / {s.chunk_count}</td>
                      <td className="text-xs">{fmtDate(s.last_reviewed_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        {can(admin.roles, "knowledge:upload") && (
          <Panel title="رفع وثيقة رسمية">
            <ActionForm action={uploadSourceAction} className="space-y-3">
              <Field label="عنوان الوثيقة"><input name="title" required className={inputCls} /></Field>
              <Field label="الجهة الناشرة">
                <input name="publisher" required list="publishers" className={inputCls} />
                <datalist id="publishers">
                  <option value="المركز الوطني لتعزيز الصحة النفسية" />
                  <option value="وزارة الصحة" />
                  <option value="هيئة الصحة العامة — وقاية" />
                </datalist>
              </Field>
              <Field label="الرابط الرسمي للوثيقة" hint="رابط https للصفحة أو الملف على الموقع الرسمي للجهة."><input name="official_url" type="url" required dir="ltr" className={inputCls} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="نوع الوثيقة">
                  <select name="document_type" className={inputCls}>
                    <option value="guide">دليل</option><option value="booklet">كتيب توعوي</option><option value="policy">سياسة / لائحة</option><option value="regulation">نظام</option><option value="report">تقرير</option><option value="faq">أسئلة شائعة</option>
                  </select>
                </Field>
                <Field label="اللغة"><select name="language" className={inputCls}><option value="ar">العربية</option><option value="en">English</option></select></Field>
                <Field label="تاريخ النشر"><input name="publication_date" type="date" className={inputCls} /></Field>
                <Field label="النسخة"><input name="version" defaultValue="1" className={inputCls} /></Field>
              </div>
              <Field label="الملف" hint="PDF أو TXT/MD، حتى ٢٠ ميجابايت. المستندات الممسوحة ضوئياً تحتاج OCR مسبقاً.">
                <input name="file" type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" required className="block w-full text-sm file:me-3 file:rounded-full file:border-0 file:bg-beige file:px-4 file:py-2 file:text-plum-deep" />
              </Field>
              <Submit>رفع واستخراج النص</Submit>
              <p className="text-xs text-taupe">بعد الرفع تبقى الوثيقة «بانتظار المراجعة» ولا تُستخدم حتى تُعتمد.</p>
            </ActionForm>
          </Panel>
        )}
      </div>
    </AdminPage>
  );
}
