// Applies supabase/migrations/*.sql to DATABASE_URL (production / Supabase). Run with the role the app uses.
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL is required"); process.exit(1); }
const sql = postgres(url, { ssl: /localhost|127\.0\.0\.1/.test(url) ? false : "require", max: 1, prepare: false });
const dir = path.join(process.cwd(), "supabase", "migrations");
await sql.unsafe(`create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())`);
const done = new Set((await sql`select version from schema_migrations`).map((r) => r.version));
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
  if (done.has(f)) { console.log("· skip", f); continue; }
  await sql.begin(async (t) => {
    await t.unsafe(fs.readFileSync(path.join(dir, f), "utf8"));
    await t`insert into schema_migrations (version) values (${f})`;
  });
  console.log("✓ applied", f);
}
await sql.end();
