export function PageHeader({ eyebrow, title, intro, children }: { eyebrow?: string; title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 pb-8 sm:px-6 md:pt-14">
      {eyebrow && <p className="mb-3 text-sm font-semibold text-rose-deep">{eyebrow}</p>}
      <h1 className="animate-rise text-3xl font-bold tracking-tight text-plum sm:text-4xl">{title}</h1>
      {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-soft">{intro}</p>}
      {children}
    </div>
  );
}
