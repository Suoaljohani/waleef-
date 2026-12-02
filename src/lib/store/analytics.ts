import "server-only";
import { getDb } from "./db";
import { config } from "@/lib/config";

/**
 * Aggregated, content-free counters only. No session ids, no message text,
 * no IP, no user agent. Breakdowns below ANALYTICS_MIN_COHORT are suppressed
 * when displayed.
 */
export async function track(metric: string, value = 1, dimension = ""): Promise<void> {
  try {
    const db = await getDb();
    await db.query(
      `insert into aggregated_analytics (day, metric, dimension, value) values (current_date, $1, $2, $3)
       on conflict (day, metric, dimension) do update set value = aggregated_analytics.value + excluded.value`,
      [metric.slice(0, 64), dimension.slice(0, 64), Math.round(value)],
    );
  } catch {
    /* analytics must never break the user flow */
  }
}

export async function logSafetyEvent(level: string, categories: string[], detector: string) {
  try {
    const db = await getDb();
    await db.query(`insert into safety_events (level, categories, detector) values ($1, $2, $3)`, [level, categories, detector]);
  } catch {
    /* never block the safety response */
  }
}

export interface MetricRow {
  metric: string;
  dimension: string;
  value: number;
}

export async function summary(days: number): Promise<MetricRow[]> {
  const db = await getDb();
  const rows = await db.query<{ metric: string; dimension: string; value: string | number | bigint }>(
    `select metric, dimension, sum(value) as value from aggregated_analytics
     where day > current_date - $1::int group by metric, dimension order by metric, dimension`,
    [days],
  );
  return rows.map((r) => ({ metric: r.metric, dimension: r.dimension, value: Number(r.value) }));
}

export async function daily(metric: string, days: number): Promise<{ day: string; value: number }[]> {
  const db = await getDb();
  const rows = await db.query<{ day: string | Date; value: string | number | bigint }>(
    `select day, sum(value) as value from aggregated_analytics where metric = $1 and day > current_date - $2::int
     group by day order by day`,
    [metric, days],
  );
  return rows.map((r) => ({ day: new Date(r.day).toISOString().slice(0, 10), value: Number(r.value) }));
}

/** k-anonymity style suppression for display. */
export function cohort(value: number): string {
  return value > 0 && value < config.analyticsMinCohort ? `< ${config.analyticsMinCohort}` : value.toLocaleString("ar-SA");
}

export async function audit(actor: { id: string; email: string } | null, action: string, targetType?: string, targetId?: string, details: Record<string, unknown> = {}) {
  const db = await getDb();
  await db.query(
    `insert into audit_logs (actor_id, actor_email, action, target_type, target_id, details) values ($1,$2,$3,$4,$5,$6::jsonb)`,
    [actor?.id ?? null, actor?.email ?? null, action, targetType ?? null, targetId ?? null, JSON.stringify(details)],
  );
}
