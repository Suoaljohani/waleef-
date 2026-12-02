import "server-only";
import crypto from "node:crypto";
import { config } from "@/lib/config";

/** 256-bit unpredictable token, URL-safe. */
export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

let devSecret: string | null = null;
function secret(): string {
  if (config.session.secret && config.session.secret.length >= 32) return config.session.secret;
  if (config.isProd) throw new Error("SESSION_SECRET must be set (>= 32 chars) in production");
  devSecret ??= crypto.randomBytes(32).toString("hex"); // dev only: sessions reset on restart
  return devSecret;
}

/** Keyed hash: a leaked database alone cannot be used to forge or look up cookies. */
export function hashToken(token: string): string {
  return crypto.createHmac("sha256", secret()).update(token).digest("hex");
}

/** Hash for rate-limit keys (IP addresses are never stored or logged in clear). */
export function hashKey(value: string): string {
  return crypto.createHmac("sha256", secret()).update("rl:" + value).digest("base64url").slice(0, 22);
}

const SCRYPT = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(password.normalize("NFKC"), salt, 64, SCRYPT);
  return ["scrypt", SCRYPT.N, salt.toString("base64"), key.toString("base64")].join("$");
}

export function verifyPassword(password: string, stored: string): boolean {
  const [alg, n, saltB64, keyB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64");
  const key = crypto.scryptSync(password.normalize("NFKC"), Buffer.from(saltB64, "base64"), expected.length, {
    ...SCRYPT,
    N: Number(n),
  });
  return crypto.timingSafeEqual(key, expected);
}

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
