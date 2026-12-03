import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { config } from "@/lib/config";
import type { PageText } from "./chunk";

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

/** Extract text page-by-page. PDFs keep real page numbers; text files use "\f" or "--- page N ---" markers. */
export async function extractPages(file: File): Promise<{ pages: PageText[]; storedPath: string | null }> {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("الملف أكبر من ٢٠ ميجابايت");
  const buf = Buffer.from(await file.arrayBuffer());
  const name = file.name.toLowerCase();
  let pages: PageText[];

  if (name.endsWith(".pdf") || buf.subarray(0, 5).toString() === "%PDF-") {
    if (buf.subarray(0, 5).toString() !== "%PDF-") throw new Error("ملف PDF غير صالح");
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: false });
    pages = (text as string[]).map((t, i) => ({ page: i + 1, text: cleanup(t) }));
  } else if (/\.(txt|md)$/.test(name)) {
    const raw = buf.toString("utf8");
    const parts = raw.includes("\f") ? raw.split("\f") : raw.split(/^-{3,}\s*(?:page|صفحة)\s*\d+\s*-{3,}$/gim);
    pages = parts.map((t, i) => ({ page: i + 1, text: cleanup(t) }));
  } else {
    throw new Error("الصيغ المدعومة: PDF أو TXT أو MD");
  }

  pages = pages.filter((p) => p.text.length > 0);
  if (pages.length === 0) throw new Error("ما تم استخراج أي نص. قد يكون الملف صوراً ممسوحة ويحتاج OCR قبل الرفع.");

  // The extracted, reviewed text lives in the database; the original file is optional.
  // Serverless hosts (Vercel) have a read-only filesystem, so we skip it there.
  let storedPath: string | null = null;
  if (!process.env.VERCEL) {
    try {
      await fs.mkdir(config.uploadDir, { recursive: true });
      const ext = name.endsWith(".pdf") ? ".pdf" : name.endsWith(".md") ? ".md" : ".txt";
      storedPath = path.join(config.uploadDir, crypto.randomUUID() + ext);
      await fs.writeFile(storedPath, buf, { mode: 0o600 });
    } catch {
      storedPath = null;
    }
  }
  return { pages, storedPath };
}

function cleanup(t: string): string {
  return t
    .replace(/\u0000/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
