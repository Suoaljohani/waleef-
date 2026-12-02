// Fails if any server secret (or a secret-looking token) appears in the client bundle.
// Run after `next build`.
import fs from "node:fs";
import path from "node:path";

const dir = path.join(process.cwd(), ".next", "static");
if (!fs.existsSync(dir)) {
  console.error("Run `npm run build` first.");
  process.exit(2);
}
const envFiles = [".env.local", ".env"].filter((f) => fs.existsSync(f));
const secrets = [];
for (const f of envFiles) {
  for (const line of fs.readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^(GROQ_API_KEY|SESSION_SECRET|EMBEDDINGS_API_KEY|DATABASE_URL|ADMIN_BOOTSTRAP_PASSWORD)=(.+)$/);
    if (m && m[2].trim().length >= 8) secrets.push([m[1], m[2].trim()]);
  }
}
const patterns = [/gsk_[A-Za-z0-9]{20,}/, /sk-[A-Za-z0-9]{20,}/, /postgres(ql)?:\/\/[^"'\s]+:[^"'\s]+@/, /service_role/];
let bad = 0;
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|css|html|json|map)$/.test(e.name)) {
      const s = fs.readFileSync(p, "utf8");
      for (const [k, v] of secrets) if (s.includes(v)) { console.error(`✗ ${k} found in ${p}`); bad++; }
      for (const re of patterns) if (re.test(s)) { console.error(`✗ pattern ${re} found in ${p}`); bad++; }
    }
  }
}
walk(dir);
if (bad) process.exit(1);
console.log(`✓ No server secrets in client bundle (${secrets.length} env secrets + ${patterns.length} patterns checked).`);
