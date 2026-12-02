import "server-only";
import { cookies, headers } from "next/headers";
import { config } from "@/lib/config";
import { createSession, findSession, purgeExpired, type AnonSession } from "@/lib/store/sessions";
import { getSettings } from "@/lib/store/settings";
import { track } from "@/lib/store/analytics";
import { hashKey } from "@/lib/crypto";

export const SESSION_COOKIE = config.isProd ? "__Host-mt_sid" : "mt_sid";

export async function currentSession(): Promise<AnonSession | null> {
  const jar = await cookies();
  return findSession(jar.get(SESSION_COOKIE)?.value);
}

/** Lazily creates an anonymous session (only when the user actually sends a message). */
export async function ensureSession(): Promise<AnonSession> {
  void purgeExpired();
  const existing = await currentSession();
  if (existing) return existing;
  const { sessionTtlHours } = await getSettings("system");
  const { token, session } = await createSession(sessionTtlHours);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: "strict",
    path: "/",
    maxAge: Math.round(sessionTtlHours * 3600),
  });
  await track("sessions_started");
  return session;
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { httpOnly: true, secure: config.isProd, sameSite: "strict", path: "/", maxAge: 0 });
}

/** Hashed client IP for rate limiting only — never stored. */
export async function clientKey(): Promise<string> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return hashKey(ip);
}

/** Same-origin check for state-changing JSON endpoints (CSRF defence in depth). */
export async function sameOrigin(): Promise<boolean> {
  const h = await headers();
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!origin) return h.get("sec-fetch-site") === "same-origin";
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
