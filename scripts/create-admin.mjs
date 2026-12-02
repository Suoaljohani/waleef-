// Creates an admin user in DATABASE_URL. Usage:
//   DATABASE_URL=... node scripts/create-admin.mjs email@org.sa "Display Name" super_admin[,knowledge_reviewer]
// The password is read from the ADMIN_PASSWORD env var (never from argv, to keep it out of shell history).
import crypto from "node:crypto";
import postgres from "postgres";

const [email, name, roles = "super_admin"] = process.argv.slice(2);
const password = process.env.ADMIN_PASSWORD ?? "";
const valid = ["super_admin", "knowledge_reviewer", "content_editor", "analytics_viewer"];
if (!process.env.DATABASE_URL || !email || password.length < 12) {
  console.error("Usage: DATABASE_URL=... ADMIN_PASSWORD=<12+ chars> node scripts/create-admin.mjs <email> <name> <roles>");
  process.exit(1);
}
const roleList = roles.split(",").map((r) => r.trim()).filter((r) => valid.includes(r));
const N = 1 << 15;
const salt = crypto.randomBytes(16);
const key = crypto.scryptSync(password.normalize("NFKC"), salt, 64, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
const hash = ["scrypt", N, salt.toString("base64"), key.toString("base64")].join("$");
const sql = postgres(process.env.DATABASE_URL, { ssl: "require", max: 1, prepare: false });
await sql`insert into admin_users (email, display_name, password_hash, roles) values (${email.toLowerCase()}, ${name || email}, ${hash}, ${roleList})`;
await sql`insert into audit_logs (action, target_type, target_id) values ('admin.create_cli', 'admin_user', ${email.toLowerCase()})`;
console.log("✓ admin created:", email, roleList.join(","));
await sql.end();
