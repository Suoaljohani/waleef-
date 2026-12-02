"use client";

import { useActionState } from "react";
import { testChatAction, testSafetyAction, type ActionState } from "@/app/admin/actions";
import { RichText } from "@/components/chat/RichText";
import { Submit, inputCls } from "./ActionForm";

export function ChatTestConsole() {
  const [state, action] = useActionState<ActionState, FormData>(testChatAction, null);
  const d = state?.data as { text: string; meta: { safety: string; mode: string } | null; refs: { n: number; title: string; page: number | null }[] } | undefined;
  return (
    <form action={action} className="space-y-3">
      <textarea name="message" rows={3} placeholder="اكتب رسالة اختبار (لا تُحفظ)…" className={inputCls} />
      <Submit>تشغيل</Submit>
      {state?.error && <p className="rounded-xl bg-pink/30 px-3 py-2 text-sm">{state.error}</p>}
      {d && (
        <div className="rounded-xl bg-cream p-4 text-sm">
          <p className="mb-2 text-xs text-taupe">السلامة: {d.meta?.safety ?? "—"} · النية: {d.meta?.mode ?? "—"} · مراجع: {d.refs.length}</p>
          <RichText text={d.text} />
          {d.refs.map((r) => <p key={r.n} className="mt-1 text-xs text-ink-soft">[{r.n}] {r.title}{r.page ? ` — ص ${r.page}` : ""}</p>)}
        </div>
      )}
    </form>
  );
}

export function SafetyTestConsole() {
  const [state, action] = useActionState<ActionState, FormData>(testSafetyAction, null);
  const v = state?.data as { level: string; categories: string[]; matched: string[] } | undefined;
  return (
    <form action={action} className="space-y-3">
      <textarea name="text" rows={2} placeholder="جملة لاختبار الطبقة الحتمية…" className={inputCls} />
      <Submit variant="ghost">فحص</Submit>
      {v && <p className="rounded-xl bg-cream px-3 py-2 text-sm">المستوى: <strong>{v.level}</strong> · الفئات: {v.categories.join("، ") || "—"} · القواعد: <span className="ltr">{v.matched.join(", ") || "—"}</span></p>}
    </form>
  );
}
