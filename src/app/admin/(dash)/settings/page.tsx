import { AdminPage, Panel, fmtDate } from "@/components/admin/ui";
import { ActionForm, Field, Submit, inputCls } from "@/components/admin/ActionForm";
import { requireAdmin, ROLE_LABELS, ROLES, type Role } from "@/lib/admin/auth";
import { getSettings } from "@/lib/store/settings";
import { getDb } from "@/lib/store/db";
import { createAdminAction, saveSystemSettingsAction, toggleAdminAction } from "../../actions";

export const metadata = { title: "إعدادات النظام" };

export default async function SettingsPage() {
  const me = await requireAdmin("system:config");
  const s = await getSettings("system");
  const db = await getDb();
  const admins = await db.query<{ id: string; email: string; display_name: string; roles: Role[]; active: boolean; last_login_at: Date | null }>(
    `select id, email, display_name, roles, active, last_login_at from admin_users order by created_at`,
  );
  return (
    <AdminPage title="إعدادات النظام">
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="الاحتفاظ بالبيانات والتشغيل">
          <ActionForm action={saveSystemSettingsAction} className="space-y-4">
            <Field label="مدة الجلسة المجهولة (ساعات)" hint="بعدها تُحذف الجلسة والمحادثة نهائياً. الافتراضي ٢٤.">
              <input name="sessionTtlHours" type="number" min="1" max="168" defaultValue={s.sessionTtlHours} className={inputCls} />
            </Field>
            <Field label="رسالة صيانة (تُوقف المحادثة مؤقتاً إذا لم تكن فارغة)">
              <input name="maintenanceMessage" defaultValue={s.maintenanceMessage} className={inputCls} />
            </Field>
            <Submit>حفظ</Submit>
          </ActionForm>
        </Panel>
        <Panel title="المشرفون">
          <ul className="mb-5 divide-y divide-line/60 text-sm">
            {admins.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <span className="font-medium">{a.display_name}</span> <span className="ltr text-xs text-taupe">{a.email}</span>
                  <span className="block text-xs text-ink-soft">{a.roles.map((r) => ROLE_LABELS[r]).join("، ")} · آخر دخول {fmtDate(a.last_login_at)}</span>
                </span>
                {a.id !== me.id && (
                  <ActionForm action={toggleAdminAction}>
                    <input type="hidden" name="id" value={a.id} />
                    <Submit variant={a.active ? "danger" : "ghost"}>{a.active ? "تعطيل" : "تفعيل"}</Submit>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
          <ActionForm action={createAdminAction} className="space-y-3 border-t border-line/60 pt-4">
            <h3 className="font-medium">إضافة مشرف</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="الاسم"><input name="display_name" className={inputCls} /></Field>
              <Field label="البريد"><input name="email" type="email" required dir="ltr" className={inputCls} /></Field>
            </div>
            <Field label="كلمة مرور مؤقتة (١٢ حرفاً على الأقل)"><input name="password" type="password" minLength={12} required dir="ltr" autoComplete="new-password" className={inputCls} /></Field>
            <fieldset className="flex flex-wrap gap-3 text-sm">
              {ROLES.map((r) => <label key={r} className="flex items-center gap-1.5"><input type="checkbox" name="roles" value={r} className="accent-[#6D405B]" /> {ROLE_LABELS[r]}</label>)}
            </fieldset>
            <Submit>إضافة</Submit>
          </ActionForm>
        </Panel>
      </div>
    </AdminPage>
  );
}
