/**
 * Splits approved, page-preserved text into retrieval chunks.
 * Each chunk stays within a single page (accurate page citations) and carries
 * the nearest preceding section heading.
 */
export interface PageText {
  page: number;
  text: string;
}
export interface Chunk {
  index: number;
  page: number;
  section: string | null;
  text: string;
}

const MAX = 900;
const OVERLAP = 150;

export function looksLikeHeading(line: string, strict = false): boolean {
  const l = line.trim();
  if (l.length < 3 || l.length > 80) return false;
  if (/[.!؟?:،,;؛]$/.test(l)) return false;
  if (/^(\d+[.)-]|[أ-ي][.)-]|الفصل|القسم|الباب|المحور|أولاً|ثانياً|ثالثاً|رابعاً|خامساً|#+\s)/.test(l)) return true;
  if (strict) return false;
  const words = l.split(/\s+/).length;
  return words <= 8 && !/\d{3,}/.test(l);
}

export function chunkPages(pages: PageText[]): Chunk[] {
  const chunks: Chunk[] = [];
  let section: string | null = null;
  let index = 0;

  for (const { page, text } of pages) {
    const paragraphs = text
      .replace(/\r/g, "")
      .split("\n")
      .map((line) => (looksLikeHeading(line, true) ? `\n\n${line.trim()}\n\n` : line))
      .join("\n")
      .split(/\n{2,}|\n(?=\s*[-•▪◦*]\s)/)
      .map((p) => p.replace(/\s*\n\s*/g, " ").trim())
      .filter(Boolean);

    let buf = "";
    let bufSection = section;
    let fresh = false;
    const flush = () => {
      fresh = false;
      const t = buf.trim();
      if (t.length >= 40) chunks.push({ index: index++, page, section: bufSection, text: t });
      buf = t.length > OVERLAP ? t.slice(-OVERLAP).replace(/^\S*\s/, "") : "";
    };

    for (const para of paragraphs) {
      if (looksLikeHeading(para)) {
        if (fresh && buf.trim().length >= 40) flush();
        buf = "";
        section = para.replace(/^#+\s*/, "");
        bufSection = section;
        continue;
      }
      if ((buf + " " + para).length > MAX && buf.trim()) flush();
      if (para.length > MAX) {
        // hard-split very long paragraphs on sentence boundaries
        for (const sentence of para.split(/(?<=[.!؟?])\s+/)) {
          if ((buf + " " + sentence).length > MAX && buf.trim()) flush();
          buf += (buf ? " " : "") + sentence;
          fresh = true;
        }
      } else {
        buf += (buf ? "\n" : "") + para;
      }
      bufSection = section;
      fresh = true;
    }
    if (fresh && buf.trim().length >= 40) {
      chunks.push({ index: index++, page, section: bufSection, text: buf.trim() });
    }
  }
  return chunks;
}
