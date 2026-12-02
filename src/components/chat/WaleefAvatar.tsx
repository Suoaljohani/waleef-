export function WaleefAvatar({ size = 36 }: { size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-[38%] bg-plum ring-2 ring-cream-light"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 48 48" width={size * 0.66} height={size * 0.66} fill="none">
        <path d="M11 19c0 11 6.5 18.5 13 18.5S37 30 37 19" stroke="#F3E8D9" strokeWidth="3.6" strokeLinecap="round" />
        <circle cx="24" cy="16" r="5" fill="#E6AEB8" />
      </svg>
    </span>
  );
}
