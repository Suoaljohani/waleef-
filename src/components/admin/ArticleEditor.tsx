import { ActionForm, Field, Submit, inputCls } from "./ActionForm";
import { saveArticleAction } from "@/app/admin/actions";
import type { Article, Category } from "@/lib/store/content";

export function ArticleEditor({ article, categories, sources }: { article?: Article; categories: Category[]; sources: { id: string; title: string; publisher: string }[] }) {
  return (
    <ActionForm action={saveArticleAction} className="space-y-4">
      {article && <input type="hidden" name="id" value={article.id} />}
      <Field label="العنوان"><input name="title" required defaultValue={article?.title} className={inputCls} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="الرابط المختصر (slug)" hint="حروف إنجليزية صغيرة وأرقام وشرطات، مثل understanding-stress">
          <input name="slug" required defaultValue={article?.slug} dir="ltr" pattern="[a-z0-9-]{3,120}" className={inputCls} />
        </Field>
        <Field label="التصنيف">
          <select name="category_id" required defaultValue={article?.category_id} className={inputCls}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
      </div>
      <Field label="وصف قصير"><textarea name="description" required rows={2} defaultValue={article?.description} className={inputCls} /></Field>
      <Field label="المحتوى" hint="فقرات تفصلها سطور فارغة. القوائم تبدأ بـ «- ». الخط العريض **هكذا**. كل معلومة يجب أن تكون مدعومة بالمصادر المختارة.">
        <textarea name="body" required rows={16} defaultValue={article?.body} dir="auto" className={`${inputCls} leading-loose`} />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">المصادر الرسمية المعتمدة (مطلوب مصدر واحد على الأقل للاعتماد)</legend>
        {sources.length === 0 ? (
          <p className="text-sm text-rose-deep">لا توجد مصادر معتمدة بعد. اعتمد مصدراً في «مصادر المعرفة» أولاً.</p>
        ) : (
          <div className="max-h-56 space-y-1.5 overflow-auto rounded-xl bg-cream p-3">
            {sources.map((s) => (
              <label key={s.id} className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="source_ids" value={s.id} defaultChecked={article?.source_ids.includes(s.id)} className="mt-1 accent-[#6D405B]" />
                <span>{s.title} <span className="text-taupe">— {s.publisher}</span></span>
              </label>
            ))}
          </div>
        )}
      </fieldset>
      <Submit>{article ? "حفظ (يعود مسودة)" : "إنشاء مسودة"}</Submit>
    </ActionForm>
  );
}
