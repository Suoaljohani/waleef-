export function AdminPage({ title, intro, actions, children }: { title: string; intro?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-plum">{title}</h1>
          {intro && <p className="mt-1 max-w-3xl text-sm text-ink-soft">{intro}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function Panel({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line/80 bg-cream-light p-5 ${className}`}>
      {title && <h2 className="mb-4 font-semibold text-ink">{title}</h2>}
      {children}
    </section>
  );
}

const STATUS: Record<string, [string, string]> = {
  pending_review: ["بانتظار المراجعة", "bg-beige text-plum-deep"],
  approved: ["معتمد", "bg-plum text-cream"],
  rejected: ["مرفوض", "bg-pink/50 text-plum-deep"],
  deactivated: ["موقوف", "bg-taupe/30 text-ink"],
  draft: ["مسودة", "bg-beige text-ink"],
  in_review: ["قيد المراجعة", "bg-pink/40 text-plum-deep"],
  published: ["منشور", "bg-rose text-ink"],
};

export function StatusBadge({ status }: { status: string }) {
  const [label, cls] = STATUS[status] ?? [status, "bg-beige"];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}

export function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line/80 bg-cream-light p-4">
      <p className="text-xs text-taupe">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-plum">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}

export const fmtDate = (d: Date | string | null | undefined) =>
  d ? new Date(d).toLocaleString("ar-SA-u-ca-gregory-nu-latn", { dateStyle: "medium", timeStyle: "short" }) : "—";
