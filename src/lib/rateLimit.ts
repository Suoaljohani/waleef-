import "server-only";
import { getDb } from "@/lib/store/db";
import { hashKey } from "@/lib/crypto";

/**
 * Fixed-window rate limiter backed by Postgres, so it holds across serverless
 * instances. Keys are stored only as HMACs. Fails open on a database error:
 * a limiter outage should not take the service down.
 */
export async function rateLimit(key: string, limit: number, windowMs = 60_000): Promise<{ ok: boolean; retryAfter: number }> {
  try {
    const db = await getDb();
    const [row] = await db.query<{ count: number; retry: number }>(
      `insert into rate_limits (key, count, reset_at)
         values ($1, 1, now() + ($2 || ' milliseconds')::interval)
       on conflict (key) do update set
         count    = case when rate_limits.reset_at <= now() then 1 else rate_limits.count + 1 end,
         reset_at = case when rate_limits.reset_at <= now() then excluded.reset_at else rate_limits.reset_at end
       returning count, ceil(extract(epoch from (reset_at - now())))::int as retry`,
      [hashKey(key), String(windowMs)],
    );
    if (Number(row.count) > limit) return { ok: false, retryAfter: Math.max(1, Number(row.retry)) };
    return { ok: true, retryAfter: 0 };
  } catch {
    return { ok: true, retryAfter: 0 };
  }
}

export async function __resetRateLimits() {
  const db = await getDb();
  await db.query(`delete from rate_limits`);
}
