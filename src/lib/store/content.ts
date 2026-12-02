import "server-only";
import { getDb } from "./db";

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  sort_order: number;
}
export interface Article {
  id: string;
  title: string;
  slug: string;
  description: string;
  body: string;
  category_id: string;
  category_name?: string;
  category_slug?: string;
  source_ids: string[];
  reading_minutes: number;
  approval_status: "draft" | "in_review" | "approved" | "rejected";
  is_published: boolean;
  published_at: Date | null;
  reviewed_at: Date | null;
  updated_at: Date;
}
export interface SourceRef {
  id: string;
  title: string;
  publisher: string;
  official_url: string;
  last_reviewed_at: Date | null;
}
export interface WeeklyTopic {
  id: string;
  title: string;
  summary: string;
  body: string;
  week_start: string | Date;
  article_id: string | null;
  article_slug?: string | null;
  source_ids: string[];
  approval_status: "draft" | "approved" | "rejected";
  is_published: boolean;
}

export async function listCategories(): Promise<Category[]> {
  const db = await getDb();
  return db.query<Category>(`select id, slug, name, description, sort_order from article_categories order by sort_order`);
}

/** Public: only approved AND published articles. */
export async function listPublishedArticles(categorySlug?: string): Promise<Article[]> {
  const db = await getDb();
  return db.query<Article>(
    `select a.*, c.name as category_name, c.slug as category_slug from articles a join article_categories c on c.id = a.category_id
     where a.is_published and a.approval_status = 'approved' and ($1::text is null or c.slug = $1)
     order by a.published_at desc nulls last`,
    [categorySlug ?? null],
  );
}

export async function getPublishedArticle(slug: string): Promise<Article | null> {
  const db = await getDb();
  const rows = await db.query<Article>(
    `select a.*, c.name as category_name, c.slug as category_slug from articles a join article_categories c on c.id = a.category_id
     where a.slug = $1 and a.is_published and a.approval_status = 'approved'`,
    [slug],
  );
  return rows[0] ?? null;
}

/** Only APPROVED sources are ever shown as references. */
export async function getApprovedSources(ids: string[]): Promise<SourceRef[]> {
  if (!ids.length) return [];
  const db = await getDb();
  return db.query<SourceRef>(
    `select id, title, publisher, official_url, last_reviewed_at from knowledge_sources where id = any($1::uuid[]) and approval_status = 'approved'`,
    [ids],
  );
}

export async function currentWeeklyTopic(): Promise<WeeklyTopic | null> {
  const db = await getDb();
  const rows = await db.query<WeeklyTopic>(
    `select w.*, a.slug as article_slug from weekly_topics w left join articles a on a.id = w.article_id and a.is_published
     where w.is_published and w.approval_status = 'approved' and w.week_start <= current_date
     order by w.week_start desc limit 1`,
  );
  return rows[0] ?? null;
}

export function readingMinutes(body: string): number {
  return Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 180));
}
