import "server-only";
import { getDb } from "@/lib/store/db";
import { DIALECT_SYNONYMS, lightStem, normalizeArabic, toSearchText, tokenize } from "@/lib/arabic";
import { chunkPages, type PageText } from "./chunk";
import { embed, toVectorLiteral } from "./embeddings";

export type ApprovalStatus = "pending_review" | "approved" | "rejected" | "deactivated";

export interface KnowledgeSource {
  id: string;
  title: string;
  publisher: string;
  official_url: string;
  document_type: string;
  publication_date: string | null;
  last_reviewed_at: Date | null;
  language: string;
  version: string;
  approval_status: ApprovalStatus;
  reviewer_id: string | null;
  review_notes: string | null;
  document_file_path: string | null;
  created_at: Date;
  updated_at: Date;
  chunk_count?: number;
  page_count?: number;
}

export interface RetrievedChunk {
  chunkId: string;
  sourceId: string;
  text: string;
  page: number | null;
  section: string | null;
  score: number;
  title: string;
  publisher: string;
  url: string;
  lastReviewedAt: string | null;
}

/** Re-chunk and (re)index an APPROVED source. Never indexes pending/rejected sources. */
export async function rebuildChunks(sourceId: string): Promise<{ chunks: number; embedded: boolean }> {
  const db = await getDb();
  const rows = await db.query<{ approval_status: ApprovalStatus; extracted_pages: PageText[] | string }>(
    `select approval_status, extracted_pages from knowledge_sources where id = $1`,
    [sourceId],
  );
  const src = rows[0];
  if (!src) throw new Error("source not found");
  await db.query(`delete from knowledge_chunks where source_id = $1`, [sourceId]);
  if (src.approval_status !== "approved") return { chunks: 0, embedded: false };

  const pages = typeof src.extracted_pages === "string" ? (JSON.parse(src.extracted_pages) as PageText[]) : src.extracted_pages;
  const chunks = chunkPages(pages);
  let vectors: number[][] | null = null;
  try {
    vectors = await embed(chunks.map((c) => (c.section ? `${c.section}\n${c.text}` : c.text)));
  } catch {
    vectors = null; // lexical index still works; admin sees "embedded: false"
  }
  await db.tx(async (q) => {
    for (const [i, c] of chunks.entries()) {
      await q(
        `insert into knowledge_chunks (source_id, chunk_index, chunk_text, search_text, page_number, section_title, embedding, metadata)
         values ($1,$2,$3,$4,$5,$6,$7::vector,$8::jsonb)`,
        [
          sourceId,
          c.index,
          c.text,
          toSearchText(`${c.section ?? ""} ${c.text}`),
          c.page,
          c.section,
          vectors ? toVectorLiteral(vectors[i]) : null,
          JSON.stringify({ chars: c.text.length }),
        ],
      );
    }
  });
  return { chunks: chunks.length, embedded: Boolean(vectors) };
}

export async function approvedSourceCount(): Promise<number> {
  const db = await getDb();
  const r = await db.query<{ n: number | string }>(
    `select count(*)::int as n from knowledge_sources s where s.approval_status = 'approved'
       and exists (select 1 from knowledge_chunks k where k.source_id = s.id)`,
  );
  return Number(r[0]?.n ?? 0);
}

export function expandQuery(query: string): string[] {
  const base = tokenize(query);
  const extra: string[] = [];
  for (const w of normalizeArabic(query).split(" ")) {
    const syn = DIALECT_SYNONYMS[w] ?? DIALECT_SYNONYMS[lightStem(w)];
    if (syn) extra.push(...syn.map((s) => lightStem(normalizeArabic(s))));
  }
  return [...new Set([...base, ...extra])].slice(0, 24);
}

/**
 * Retrieval over APPROVED sources only (enforced in SQL, not just in app code).
 * Vector search when embeddings exist; otherwise lexical search with term-coverage scoring.
 */
export async function retrieve(query: string, opts: { topK: number; minScore: number }): Promise<RetrievedChunk[]> {
  const db = await getDb();
  const terms = expandQuery(query);
  if (terms.length === 0) return [];

  type Row = {
    chunk_id: string; source_id: string; chunk_text: string; search_text: string; page_number: number | null;
    section_title: string | null; title: string; publisher: string; official_url: string; last_reviewed_at: Date | null; sim?: number;
  };
  const cols = `k.id as chunk_id, k.source_id, k.chunk_text, k.search_text, k.page_number, k.section_title,
                s.title, s.publisher, s.official_url, s.last_reviewed_at`;
  const approved = `s.approval_status = 'approved'`;

  let rows: Row[] = [];
  let vectorMode = false;
  try {
    const qv = await embed([query]);
    if (qv) {
      rows = await db.query<Row>(
        `select ${cols}, 1 - (k.embedding <=> $1::vector) as sim
           from knowledge_chunks k join knowledge_sources s on s.id = k.source_id
          where ${approved} and k.embedding is not null
          order by k.embedding <=> $1::vector limit $2`,
        [toVectorLiteral(qv[0]), opts.topK * 3],
      );
      vectorMode = rows.length > 0;
    }
  } catch {
    vectorMode = false;
  }

  if (!vectorMode) {
    const tsq = terms.map((t) => t.replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean).map((t) => `${t}:*`).join(" | ");
    if (!tsq) return [];
    rows = await db.query<Row>(
      `select ${cols}
         from knowledge_chunks k join knowledge_sources s on s.id = k.source_id
        where ${approved} and to_tsvector('simple', k.search_text) @@ to_tsquery('simple', $1)
        order by ts_rank_cd(to_tsvector('simple', k.search_text), to_tsquery('simple', $1)) desc
        limit 40`,
      [tsq],
    );
  }

  const baseTerms = tokenize(query);
  const scored = rows.map((r) => {
    let score: number;
    if (vectorMode) score = Number(r.sim ?? 0);
    else {
      const words = new Set(r.search_text.split(" "));
      const hit = (t: string) => words.has(t) || [...words].some((w) => w.length > 3 && t.length > 3 && (w.startsWith(t) || t.startsWith(w)));
      const matched = baseTerms.filter(hit).length;
      const synMatched = terms.filter((t) => !baseTerms.includes(t)).filter(hit).length;
      score = baseTerms.length ? Math.min(1, (matched + 0.5 * synMatched) / baseTerms.length) : 0;
      if (matched + synMatched < Math.min(2, terms.length)) score = Math.min(score, 0.2);
    }
    return {
      chunkId: r.chunk_id, sourceId: r.source_id, text: r.chunk_text, page: r.page_number, section: r.section_title,
      score, title: r.title, publisher: r.publisher, url: r.official_url,
      lastReviewedAt: r.last_reviewed_at ? new Date(r.last_reviewed_at).toISOString().slice(0, 10) : null,
    } satisfies RetrievedChunk;
  });

  return scored
    .filter((c) => c.score >= opts.minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, opts.topK);
}
