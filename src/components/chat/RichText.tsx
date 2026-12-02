import { Fragment, type ReactNode } from "react";

/** Minimal, safe markdown-ish renderer (no HTML injection): paragraphs, lists, **bold**, [n] citations. */
function inline(text: string, keyBase: string, onCite?: (n: number) => void): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\[\d{1,2}\])/g).filter(Boolean);
  return parts.map((p, i) => {
    const key = `${keyBase}-${i}`;
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={key}>{p.slice(2, -2)}</strong>;
    const m = p.match(/^\[(\d{1,2})\]$/);
    if (m) {
      const n = Number(m[1]);
      return (
        <button
          key={key}
          type="button"
          onClick={() => onCite?.(n)}
          className="mx-0.5 inline-grid h-[1.35em] min-w-[1.35em] translate-y-[-0.3em] place-items-center rounded-full bg-pink/70 px-1 align-baseline text-[0.68em] font-semibold text-plum-deep hover:bg-rose hover:text-ink"
          aria-label={`المصدر ${n}`}
        >
          {n}
        </button>
      );
    }
    return <Fragment key={key}>{p}</Fragment>;
  });
}

export function RichText({ text, onCite }: { text: string; onCite?: (n: number) => void }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/);
  return (
    <div className="space-y-2.5">
      {blocks.map((block, bi) => {
        const lines = block.split("\n").filter((l) => l.trim());
        const isList = lines.length > 0 && lines.every((l) => /^\s*([-•*▪]|\d+[.)-])\s+/.test(l));
        if (isList) {
          const ordered = /^\s*\d/.test(lines[0]);
          const Tag = ordered ? "ol" : "ul";
          return (
            <Tag key={bi} className={`${ordered ? "list-decimal" : "list-disc"} space-y-1 ps-5 marker:text-rose`}>
              {lines.map((l, li) => (
                <li key={li}>{inline(l.replace(/^\s*([-•*▪]|\d+[.)-])\s+/, ""), `${bi}-${li}`, onCite)}</li>
              ))}
            </Tag>
          );
        }
        return (
          <p key={bi}>
            {lines.map((l, li) => (
              <Fragment key={li}>
                {li > 0 && <br />}
                {inline(l.replace(/^#+\s*/, ""), `${bi}-${li}`, onCite)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
