import "server-only";
import fs from "node:fs";
import path from "node:path";
import { config } from "@/lib/config";

/**
 * Minimal SQL gateway. Production: PostgreSQL / Supabase via `postgres`.
 * Local dev & tests: embedded PGlite (real Postgres compiled to WASM, with pgvector).
 * All queries are parameterised ($1, $2 …) — never interpolate user input.
 */
export interface Db {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
  tx<T>(fn: (q: Db["query"]) => Promise<T>): Promise<T>;
  /** Run a multi-statement script without parameters (migrations only). */
  exec(script: string): Promise<void>;
  kind: "postgres" | "pglite";
}

const MIGRATIONS_DIR = path.join(process.cwd(), "supabase", "migrations");

let dbPromise: Promise<Db> | null = null;
const g = globalThis as unknown as { __masahaDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (g.__masahaDb) return g.__masahaDb;
  dbPromise ??= init();
  g.__masahaDb = dbPromise;
  return dbPromise;
}

/** Test helper: drop the cached connection so a fresh in-memory DB is created. */
export function __resetDbForTests() {
  dbPromise = null;
  g.__masahaDb = undefined;
}

async function init(): Promise<Db> {
  if (!config.db.url && process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Serverless hosts need a real Postgres database (see README → Deployment).");
  }
  const db = config.db.url ? await initPostgres(config.db.url) : await initPglite();
  if (db.kind === "pglite") await runMigrations(db);
  // Production: apply pending migrations on first connect (idempotent, serialised by an
  // advisory lock), so a fresh database works without a manual step. Set AUTO_MIGRATE=0 to opt out.
  else if (process.env.AUTO_MIGRATE !== "0") await runMigrationsLocked(db);
  return db;
}

/** Drop provider-specific query params (e.g. Supabase's `supa=`, `pgbouncer=`) that Postgres would reject; TLS is set below. */
export function cleanDbUrl(raw: string): string {
  try {
    const u = new URL(raw);
    for (const k of [...u.searchParams.keys()]) if (k !== "options") u.searchParams.delete(k);
    return u.toString();
  } catch {
    return raw;
  }
}

async function initPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const sql = postgres(cleanDbUrl(url), {
    max: process.env.VERCEL ? 3 : 10,
    idle_timeout: 30,
    connect_timeout: 10,
    prepare: false, // compatible with Supabase transaction pooler
    onnotice: () => {},
    ssl: /localhost|127\.0\.0\.1/.test(url) ? false : "require",
    types: {
      bigint: postgres.BigInt,
      // Callers pass JSON as text (works the same on PGlite); don't double-encode it into a jsonb string.
      json: { to: 114, from: [114, 3802], serialize: (x: unknown) => (typeof x === "string" ? x : JSON.stringify(x)), parse: (x: string) => JSON.parse(x) },
    },
  });
  const run = (s: typeof sql) =>
    async <T,>(text: string, params: unknown[] = []) =>
      (await s.unsafe(text, params as never[])) as unknown as T[];
  return {
    kind: "postgres",
    query: run(sql) as Db["query"],
    exec: async (script) => { await sql.unsafe(script); },
    tx: (fn) => sql.begin((t) => fn(run(t as unknown as typeof sql) as Db["query"])) as never,
  };
}

async function initPglite(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { vector } = await import("@electric-sql/pglite-pgvector");
  const { pgcrypto } = await import("@electric-sql/pglite/contrib/pgcrypto");
  const dir = config.db.pgliteDir;
  if (!dir.startsWith("memory://")) fs.mkdirSync(dir, { recursive: true });
  const pg = await PGlite.create(dir, { extensions: { vector, pgcrypto } });
  const query = async <T,>(text: string, params: unknown[] = []) =>
    (await pg.query<T>(text, params as unknown[])).rows;
  let chain: Promise<unknown> = Promise.resolve();
  return {
    kind: "pglite",
    query: query as Db["query"],
    exec: async (script) => { await pg.exec(script); },
    // PGlite is single-connection: serialise transactions.
    tx: (fn) => {
      const p = chain.then(() => pg.transaction((t) => fn((async (text: string, params: unknown[] = []) =>
        (await t.query(text, params as unknown[])).rows) as Db["query"])));
      chain = p.catch(() => undefined);
      return p;
    },
  };
}

export async function runMigrations(db: Db) {
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
  await db.query(`create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())`);
  const done = new Set((await db.query<{ version: string }>(`select version from schema_migrations`)).map((r) => r.version));
  for (const f of files) {
    if (done.has(f)) continue;
    const sqlText = fs.readFileSync(path.join(MIGRATIONS_DIR, f), "utf8");
    await db.exec(sqlText);
    await db.query(`insert into schema_migrations (version) values ($1) on conflict do nothing`, [f]);
  }
}


async function runMigrationsLocked(db: Db) {
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
  await db.tx(async (q) => {
    await q(`select pg_advisory_xact_lock(727274161)`);
    await q(`create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())`);
    const done = new Set((await q<{ version: string }>(`select version from schema_migrations`)).map((r) => r.version));
    for (const f of files) {
      if (done.has(f)) continue;
      await q(fs.readFileSync(path.join(MIGRATIONS_DIR, f), "utf8"));
      await q(`insert into schema_migrations (version) values ($1) on conflict do nothing`, [f]);
    }
  });
}
