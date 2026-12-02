"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/app/admin/actions";

type Action = (s: ActionState, f: FormData) => Promise<ActionState>;

export function ActionForm({
  action,
  children,
  className = "",
  render,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  render?: (state: ActionState) => React.ReactNode;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className={className}>
      {children}
      {state?.error && <p role="alert" className="mt-3 rounded-xl bg-pink/30 px-3 py-2 text-sm text-plum-deep">{state.error}</p>}
      {state?.message && <p role="status" className="mt-3 rounded-xl bg-beige px-3 py-2 text-sm text-plum-deep">{state.message}</p>}
      {render?.(state)}
    </form>
  );
}

export function Submit({ children, variant = "primary", name, value, confirm }: { children: React.ReactNode; variant?: "primary" | "ghost" | "danger"; name?: string; value?: string; confirm?: string }) {
  const { pending } = useFormStatus();
  const cls =
    variant === "primary"
      ? "bg-plum text-cream hover:bg-plum-deep"
      : variant === "danger"
        ? "border border-rose-deep/40 text-rose-deep hover:bg-pink/20"
        : "border border-line text-ink hover:bg-beige";
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className={`inline-flex min-h-10 items-center justify-center rounded-full px-5 py-2 text-sm font-semibold transition disabled:opacity-60 ${cls}`}
    >
      {pending ? "جارٍ…" : children}
    </button>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-taupe">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-xl border border-line bg-cream px-3 py-2.5 text-sm text-ink focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/30";
