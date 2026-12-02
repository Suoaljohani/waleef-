import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { config } from "@/lib/config";
import { getDb } from "@/lib/store/db";
import { hashPassword, hashToken, randomToken, verifyPassword } from "@/lib/crypto";
import { audit } from "@/lib/store/analytics";

export type Role = "super_admin" | "knowledge_reviewer" | "content_editor" | "analytics_viewer";
export const ROLES: Role[] = ["super_admin", "knowledge_reviewer", "content_editor", "analytics_viewer"];
export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "مدير عام",
  knowledge_reviewer: "مراجع المعرفة",
  content_editor: "محرر المحتوى",
  analytics_viewer: "مطّلع التحليلات",
};

export type Permission =
  | "overview" | "knowledge:read" | "knowledge:upload" | "knowledge:review"
  | "content:write" | "content:publish" | "weekly:write"
  | "ai:config" | "safety:config" | "analytics:read" | "feedback:read"
  | "system:config" | "audit:read" | "admins:manage";

const MATRIX: Record<Role, Permission[]> = {
  super_admin: [
    "overview", "knowledge:read", "knowledge:upload", "knowledge:review", "content:write", "content:publish", "weekly:write",
    "ai:config", "safety:config", "analytics:read", "feedback:read", "system:config", "audit:read", "admins:manage",
  ],
  knowledge_reviewer: ["overview", "knowledge:read", "knowledge:upload", "knowledge:review", "content:publish"],
  content_editor: ["overview", "knowledge:read", "content:write", "weekly:write"],
  analytics_viewer: ["overview", "analytics:read", "feedback:read"],
};

export function can(roles: Role[], p: Permission): boolean {
  return roles.some((r) => MATRIX[r]?.includes(p));
}

export interface AdminUser {
  id: string;
  email: string;
  display_name: string;
  roles: Role[];
}

export const ADMIN_COOKIE = config.isProd ? "__Host-mt_admin" : "mt_admin";

let bootstrapped = false;
/** Creates the first super admin from env, only if no admin exists yet. */
export async function ensureBootstrapAdmin() {
  if (bootstrapped) return;
  bootstrapped = true;
  const { email, password } = config.bootstrapAdmin;
  if (!email || !password) return;
  if (password.length < 12) {
    console.warn("[admin] ADMIN_BOOTSTRAP_PASSWORD must be at least 12 characters; bootstrap skipped.");
    return;
  }
  const db = await getDb();
  const n = await db.query<{ n: number }>(`select count(*)::int as n from admin_users`);
  if (Number(n[0].n) > 0) return;
  await db.query(`insert into admin_users (email, display_name, password_hash, roles) values ($1,$2,$3,$4)`, [
    email,
    "المدير العام",
    hashPassword(password),
    ["super_admin"],
  ]);
  await audit(null, "admin.bootstrap", "admin_user", email);
}

const DUMMY_HASH = hashPassword("dummy-password-for-timing");

export async function login(email: string, password: string): Promise<{ ok: true; token: string } | { ok: false; reason: "invalid" | "locked" }> {
  await ensureBootstrapAdmin();
  const db = await getDb();
  const rows = await db.query<AdminUser & { password_hash: string; active: boolean; locked_until: Date | null; failed_logins: number }>(
    `select id, email, display_name, roles, password_hash, active, locked_until, failed_logins from admin_users where email = $1`,
    [email.trim().toLowerCase()],
  );
  const u = rows[0];
  if (!u) {
    verifyPassword(password, DUMMY_HASH); // equalise timing
    return { ok: false, reason: "invalid" };
  }
  if (u.locked_until && new Date(u.locked_until) > new Date()) return { ok: false, reason: "locked" };
  if (!u.active || !verifyPassword(password, u.password_hash)) {
    const fails = u.failed_logins + 1;
    await db.query(
      `update admin_users set failed_logins = $2, locked_until = case when $2 >= 5 then now() + interval '15 minutes' else locked_until end where id = $1`,
      [u.id, fails >= 5 ? 0 : fails],
    );
    await audit({ id: u.id, email: u.email }, "admin.login_failed");
    return { ok: false, reason: fails >= 5 ? "locked" : "invalid" };
  }
  const token = randomToken(32);
  await db.query(`insert into admin_sessions (admin_id, token_hash, expires_at) values ($1,$2, now() + ($3 || ' hours')::interval)`, [
    u.id,
    hashToken(token),
    String(config.session.adminHours),
  ]);
  await db.query(`update admin_users set failed_logins = 0, locked_until = null, last_login_at = now() where id = $1`, [u.id]);
  await audit({ id: u.id, email: u.email }, "admin.login");
  return { ok: true, token };
}

export async function setAdminCookie(token: string) {
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: "strict",
    path: "/",
    maxAge: config.session.adminHours * 3600,
  });
}

export async function currentAdmin(): Promise<AdminUser | null> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token || !/^[A-Za-z0-9_-]{40,64}$/.test(token)) return null;
  const db = await getDb();
  const rows = await db.query<AdminUser>(
    `select u.id, u.email, u.display_name, u.roles from admin_sessions s join admin_users u on u.id = s.admin_id
     where s.token_hash = $1 and s.expires_at > now() and u.active`,
    [hashToken(token)],
  );
  return rows[0] ?? null;
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.query(`delete from admin_sessions where token_hash = $1`, [hashToken(token)]);
  }
  jar.set(ADMIN_COOKIE, "", { path: "/", maxAge: 0, httpOnly: true, secure: config.isProd, sameSite: "strict" });
}

/** Server-side guard for pages and server actions. */
export async function requireAdmin(p?: Permission): Promise<AdminUser> {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  if (p && !can(admin.roles, p)) redirect("/admin?denied=1");
  return admin;
}

/** Guard variant for server actions returning errors instead of redirecting. */
export async function assertPermission(p: Permission): Promise<AdminUser> {
  const admin = await currentAdmin();
  if (!admin || !can(admin.roles, p)) throw new Error("forbidden");
  return admin;
}
