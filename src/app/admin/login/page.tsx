import { redirect } from "next/navigation";
import { LogoMark } from "@/components/Logo";
import { ActionForm, Field, Submit, inputCls } from "@/components/admin/ActionForm";
import { loginAction } from "../actions";
import { currentAdmin, ensureBootstrapAdmin } from "@/lib/admin/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  await ensureBootstrapAdmin();
  if (await currentAdmin()) redirect("/admin");
  return (
    <main id="main" className="paper grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm rounded-3xl border border-line bg-cream-light p-8 shadow-lift">
        <LogoMark size={48} />
        <h1 className="mt-4 text-xl font-bold text-plum">لوحة إدارة مساحة تفهمك</h1>
        <p className="mt-1 text-sm text-ink-soft">للمشرفين المصرّح لهم فقط. لوحة الإدارة لا تتيح قراءة محادثات المستخدمين.</p>
        <ActionForm action={loginAction} className="mt-6 space-y-4">
          <Field label="البريد الإلكتروني">
            <input name="email" type="email" required autoComplete="username" dir="ltr" className={inputCls} />
          </Field>
          <Field label="كلمة المرور">
            <input name="password" type="password" required autoComplete="current-password" dir="ltr" className={inputCls} />
          </Field>
          <Submit>دخول</Submit>
        </ActionForm>
      </div>
    </main>
  );
}
