/**
 * The mark: two nested open vessels holding a small circle — "a space that holds you".
 * No brains, crosses, or clinical symbols. The outer line is the space (plum),
 * the inner line is understanding (rose), the dot is the person (pink).
 */
export function LogoMark({ size = 40, className = "", title }: { size?: number; className?: string; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path d="M9 17.5c0 13 7.5 22 15 22s15-9 15-22" stroke="#6D405B" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M15.5 20.5c0 8 4 13.2 8.5 13.2s8.5-5.2 8.5-13.2" stroke="#C77F91" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="24" cy="15" r="4.4" fill="#E6AEB8" />
      <circle cx="24" cy="15" r="4.4" stroke="#C77F91" strokeWidth="1.2" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={compact ? 32 : 38} />
      <span className="leading-none">
        <span className="block text-[1.15rem] font-semibold tracking-tight text-plum">مساحة تفهمك</span>
        {!compact && <span className="mt-1 block text-[0.7rem] font-medium text-taupe">مساحة آمنة للفهم والوعي</span>}
      </span>
    </span>
  );
}
