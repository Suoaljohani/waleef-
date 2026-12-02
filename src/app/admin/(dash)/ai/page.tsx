import { AdminPage, Panel } from "@/components/admin/ui";
import { ActionForm, Field, Submit, inputCls } from "@/components/admin/ActionForm";
import { ChatTestConsole } from "@/components/admin/TestConsole";
import { requireAdmin } from "@/lib/admin/auth";
import { getSettings } from "@/lib/store/settings";
import { getProvider } from "@/lib/ai/provider";
import { config, embeddingsEnabled } from "@/lib/config";
import { BASE_POLICY, WALEEF_PERSONA } from "@/lib/ai/persona";
import { saveAiSettingsAction } from "../../actions";

export const metadata = { title: "إعدادات الذكاء الاصطناعي" };

export default async function AiPage() {
  await requireAdmin("ai:config");
  const s = await getSettings("ai");
  let models: string[] = [];
  let modelErr = "";
  try {
    models = await getProvider().listModels();
  } catch (e) {
    modelErr = (e as Error).message;
  }
  return (
    <AdminPage title="إعدادات الذكاء الاصطناعي" intro="المزوّد والمفتاح يُضبطان في متغيرات البيئة على الخادم فقط. التبديل لمزوّد آخر يتطلب مراجعة شروط معالجة البيانات أولاً.">
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Panel title="الإعدادات">
          <ActionForm action={saveAiSettingsAction} className="space-y-4">
            <p className="text-sm text-ink-soft">المزوّد: <span className="ltr font-medium">{config.ai.provider}</span> · <span className="ltr">{config.ai.baseUrl}</span></p>
            {modelErr && <p className="text-sm text-rose-deep">تعذّر جلب قائمة النماذج: {modelErr}</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="النموذج الأساسي" hint="يتم التحقق من توفره لدى المزوّد قبل الحفظ.">
                <input name="model" list="models" defaultValue={s.model} dir="ltr" className={inputCls} />
              </Field>
              <Field label="النموذج الاحتياطي (نفس المزوّد)">
                <input name="fallbackModel" list="models" defaultValue={s.fallbackModel} dir="ltr" className={inputCls} />
              </Field>
              <datalist id="models">{models.map((m) => <option key={m} value={m} />)}</datalist>
              <Field label="درجة الحرارة (0–1.2)"><input name="temperature" type="number" step="0.05" min="0" max="1.2" defaultValue={s.temperature} className={inputCls} /></Field>
              <Field label="أقصى طول للرد (tokens)"><input name="maxTokens" type="number" min="150" max="2000" defaultValue={s.maxTokens} className={inputCls} /></Field>
              <Field label="عدد المقاطع المسترجعة"><input name="retrievalTopK" type="number" min="1" max="8" defaultValue={s.retrievalTopK} className={inputCls} /></Field>
              <Field label="حد الصلة الأدنى" hint={embeddingsEnabled() ? "تشابه جيب التمام (0–1)" : "نسبة تغطية كلمات السؤال (0–1)"}>
                <input name="retrievalMinScore" type="number" step="0.01" min="0.05" max="0.95" defaultValue={s.retrievalMinScore} className={inputCls} />
              </Field>
              <Field label="عدد أدوار السياق"><input name="historyTurns" type="number" min="2" max="30" defaultValue={s.historyTurns} className={inputCls} /></Field>
            </div>
            <Field label="اقتراحات بدء المحادثة (سطر لكل اقتراح)"><textarea name="suggestedPrompts" rows={5} defaultValue={s.suggestedPrompts.join("\n")} className={inputCls} /></Field>
            <Field label="تعليمات إضافية" hint="تُضاف بعد السياسة الأساسية وشخصية وليف ولا تستطيع تجاوزهما.">
              <textarea name="additionalInstructions" rows={4} defaultValue={s.additionalInstructions} className={inputCls} />
            </Field>
            <Submit>حفظ</Submit>
          </ActionForm>
        </Panel>
        <div className="space-y-6">
          <Panel title="محادثة اختبار"><ChatTestConsole /></Panel>
          <Panel title="السياسة الأساسية وشخصية وليف (للقراءة)">
            <details>
              <summary className="cursor-pointer text-sm text-plum">عرض النص الكامل</summary>
              <pre className="mt-3 max-h-[420px] overflow-auto whitespace-pre-wrap rounded-xl bg-cream p-3 text-xs leading-relaxed">{BASE_POLICY}{"\n\n"}{WALEEF_PERSONA}</pre>
            </details>
            <p className="mt-2 text-xs text-taupe">تعديل هذه النصوص يتم عبر الكود ومراجعة الفريق (src/lib/ai/persona.ts).</p>
          </Panel>
        </div>
      </div>
    </AdminPage>
  );
}
