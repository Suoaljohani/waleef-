import { AdminPage, Panel } from "@/components/admin/ui";
import { ActionForm, Field, Submit, inputCls } from "@/components/admin/ActionForm";
import { SafetyTestConsole } from "@/components/admin/TestConsole";
import { requireAdmin } from "@/lib/admin/auth";
import { getSettings } from "@/lib/store/settings";
import { config } from "@/lib/config";
import { saveSafetySettingsAction } from "../../actions";

export const metadata = { title: "إعدادات السلامة" };

export default async function SafetyPage() {
  await requireAdmin("safety:config");
  const s = await getSettings("safety");
  const slots = [...s.resources, ...Array.from({ length: Math.max(0, 6 - s.resources.length) }, () => null)].slice(0, 6);
  const unverified = s.resources.filter((r) => !r.verified).length;
  return (
    <AdminPage title="إعدادات السلامة" intro="طبقة السلامة الحتمية تعمل دائماً قبل أي نموذج لغوي ولا يمكن تعطيلها. المصنّف المعتمد على النموذج رأي ثانٍ يرفع المستوى فقط.">
      {unverified > 0 && (
        <p role="alert" className="mb-4 rounded-xl bg-pink/30 px-4 py-3 text-sm text-plum-deep">
          يوجد {unverified} رقم طوارئ غير مُتحقق منه. يجب التحقق من كل رقم مع الجهة الرسمية ومراجعته من مختص قبل الإطلاق.
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Panel title="أرقام المساعدة والطوارئ">
          <ActionForm action={saveSafetySettingsAction} className="space-y-5">
            {slots.map((r, i) => (
              <fieldset key={i} className="grid gap-2 rounded-xl bg-cream p-3 sm:grid-cols-[1fr_120px_1.4fr_120px]">
                <input type="hidden" name={`r${i}_id`} defaultValue={r?.id ?? ""} />
                <input name={`r${i}_name`} defaultValue={r?.name ?? ""} placeholder="اسم الجهة" className={inputCls} aria-label="اسم الجهة" />
                <input name={`r${i}_number`} defaultValue={r?.number ?? ""} placeholder="الرقم" dir="ltr" className={inputCls} aria-label="الرقم" />
                <input name={`r${i}_description`} defaultValue={r?.description ?? ""} placeholder="الوصف" className={inputCls} aria-label="الوصف" />
                <select name={`r${i}_kind`} defaultValue={r?.kind ?? "emergency"} className={inputCls} aria-label="النوع">
                  <option value="emergency">طوارئ</option><option value="guidance">توجيه</option>
                </select>
                <label className="flex items-center gap-2 text-xs sm:col-span-4"><input type="checkbox" name={`r${i}_verified`} defaultChecked={r?.verified} className="accent-[#6D405B]" /> تم التحقق من الرقم مع الجهة الرسمية</label>
              </fieldset>
            ))}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="useModelClassifier" defaultChecked={s.useModelClassifier} disabled={!config.ai.safetyModel} className="accent-[#6D405B]" />
              تفعيل المصنّف المعتمد على النموذج ({config.ai.safetyModel || "غير مهيأ — GROQ_SAFETY_MODEL"})
            </label>
            <Field label="مدة وضع السلامة بعد مؤشر عالٍ (دقائق)"><input name="safetyModeMinutes" type="number" min="10" max="240" defaultValue={s.safetyModeMinutes} className={inputCls} /></Field>
            <Field label="عبارات إضافية (سطر لكل عبارة، بصيغة level:عبارة)" hint="level = elevated | high | critical. تُضاف للمعجم الأساسي ولا تستبدله.">
              <textarea name="customTerms" rows={5} dir="auto" defaultValue={s.customTerms.map((t) => `${t.level}:${t.term}`).join("\n")} className={inputCls} />
            </Field>
            <Submit>حفظ</Submit>
          </ActionForm>
        </Panel>
        <div className="space-y-6">
          <Panel title="اختبار الطبقة الحتمية"><SafetyTestConsole /></Panel>
          <Panel title="ما يحدث عند مؤشر خطر">
            <ol className="list-decimal space-y-1.5 ps-5 text-sm text-ink-soft">
              <li>يتوقف المحتوى التثقيفي العادي.</li>
              <li>يُرسل رد ثابت مراجَع (لا يولّده النموذج) يسأل بلطف عن الخطر الحالي.</li>
              <li>تظهر بطاقة أرقام الطوارئ في المحادثة.</li>
              <li>تدخل المحادثة «وضع السلامة» للمدة المحددة.</li>
              <li>يُسجّل الحدث كعدد ونوع فقط — بدون نص ولا ربط بالجلسة.</li>
              <li>لا يدّعي النظام أبداً وجود مراقبة بشرية أو إبلاغ أي جهة.</li>
            </ol>
          </Panel>
        </div>
      </div>
    </AdminPage>
  );
}
