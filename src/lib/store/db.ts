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
  const db = config.db.url ? await initPostgres(config.db.url) : await initPglite();
  if (db.kind === "pglite") await runMigrations(db); // production migrations run via `npm run db:migrate`
  return db;
}

async function initPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, {
    max: 10,
    idle_timeout: 30,
    connect_timeout: 10,
    prepare: false, // compatible with Supabase transaction pooler
    ssl: /localhost|127\.0\.0\.1/.test(url) ? false : "require",
    types: { bigint: postgres.BigInt },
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

