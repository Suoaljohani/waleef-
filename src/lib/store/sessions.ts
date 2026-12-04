import "server-only";
import { getDb } from "./db";
import { hashToken, randomToken, isUuid } from "@/lib/crypto";
import type { SafetyLevel } from "@/lib/safety/engine";

export interface AnonSession {
  id: string;
  expires_at: Date;
}
export interface Conversation {
  id: string;
  session_id: string;
  safety_level: SafetyLevel;
  safety_until: Date | null;
}
export interface StoredMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: Date;
  metadata: Record<string, unknown>;
}

/** Creates a session; returns the raw token (cookie only — never stored). */
export async function createSession(ttlHours: number): Promise<{ token: string; session: AnonSession }> {
  const db = await getDb();
  const token = randomToken(32);
  const rows = await db.query<AnonSession>(
    `insert into anonymous_sessions (token_hash, expires_at) values ($1, now() + ($2 || ' hours')::interval)
     returning id, expires_at`,
    [hashToken(token), String(ttlHours)],
  );
  return { token, session: rows[0] };
}

/** Resolves a cookie token to a live session, or null. Ownership = possession of the token. */
export async function findSession(token: string | undefined | null): Promise<AnonSession | null> {
  if (!token || token.length < 40 || token.length > 64 || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
  const db = await getDb();
  const rows = await db.query<AnonSession>(
    `select id, expires_at from anonymous_sessions
     where token_hash = $1 and ended_at is null and expires_at > now()`,
    [hashToken(token)],
  );
  return rows[0] ?? null;
}

/** End session: hard-delete the session and (via cascade) all its conversations and messages. */
export async function endSession(sessionId: string): Promise<void> {
  if (!isUuid(sessionId)) return;
  const db = await getDb();
  await db.query(`update feedback set conversation_id = null where conversation_id in (select id from conversations where session_id = $1)`, [sessionId]);
  await db.query(`delete from anonymous_sessions where id = $1`, [sessionId]);
}

export async function getActiveConversation(sessionId: string): Promise<Conversation | null> {
  const db = await getDb();
  const rows = await db.query<Conversation>(
    `select id, session_id, safety_level, safety_until from conversations
     where session_id = $1 and deleted_at is null order by created_at desc limit 1`,
    [sessionId],
  );
  return rows[0] ?? null;
}

export async function getOrCreateConversation(sessionId: string): Promise<Conversation> {
  const existing = await getActiveConversation(sessionId);
  if (existing) return existing;
  const db = await getDb();
  const rows = await db.query<Conversation>(
    `insert into conversations (session_id) values ($1) returning id, session_id, safety_level, safety_until`,
    [sessionId],
  );
  return rows[0];
}

/** "New conversation": the previous conversation's messages are deleted, not archived. */
export async function startNewConversation(sessionId: string): Promise<Conversation> {
  const db = await getDb();
  const old = await db.query<{ id: string }>(`select id from conversations where session_id = $1`, [sessionId]);
  if (old.length) {
    await db.query(`update feedback set conversation_id = null where conversation_id = any($1::uuid[])`, [old.map((o) => o.id)]);
    await db.query(`delete from conversations where session_id = $1`, [sessionId]);
  }
  return getOrCreateConversation(sessionId);
}

/** Every read is scoped by BOTH conversation id and owning session id (prevents IDOR). */
export async function getMessages(sessionId: string, conversationId: string, limit = 200): Promise<StoredMessage[]> {
  if (!isUuid(conversationId)) return [];
  const db = await getDb();
  return db.query<StoredMessage>(
    `select m.id, m.role, m.content, m.created_at, m.metadata
       from messages m join conversations c on c.id = m.conversation_id
      where c.id = $1 and c.session_id = $2 and c.deleted_at is null
      order by m.created_at asc, m.id asc limit $3`,
    [conversationId, sessionId, limit],
  );
}

export async function addMessage(
  sessionId: string,
  conversationId: string,
  role: "user" | "assistant",
  content: string,
  metadata: Record<string, unknown> = {},
): Promise<string> {
  const db = await getDb();
  const rows = await db.query<{ id: string }>(
    `insert into messages (conversation_id, role, content, metadata)
     select c.id, $3, $4, $5::jsonb from conversations c where c.id = $1 and c.session_id = $2
     returning id`,
    [conversationId, sessionId, role, content.slice(0, 8000), JSON.stringify(metadata)],
  );
  if (!rows[0]) throw new Error("conversation not owned by session");
  await db.query(`update conversations set updated_at = now() where id = $1`, [conversationId]);
  return rows[0].id;
}

export async function setConversationSafety(conversationId: string, level: SafetyLevel, minutes: number) {
  const db = await getDb();
  await db.query(
    `update conversations set safety_level = $2, safety_until = now() + ($3 || ' minutes')::interval where id = $1`,
    [conversationId, level, String(minutes)],
  );
}

let lastPurge = 0;
/** Retention: hard-delete expired / ended sessions (cascades to conversations & messages). */
export async function purgeExpired(force = false): Promise<number> {
  if (!force && Date.now() - lastPurge < 10 * 60_000) return 0;
  lastPurge = Date.now();
  const db = await getDb();
  await db.query(`update feedback set conversation_id = null where conversation_id in (
     select c.id from conversations c join anonymous_sessions s on s.id = c.session_id
     where s.expires_at <= now() or s.ended_at is not null)`);
  const rows = await db.query<{ id: string }>(
    `delete from anonymous_sessions where expires_at <= now() or ended_at is not null returning id`,
  );
  await db.query(`delete from admin_sessions where expires_at <= now()`);
  await db.query(`delete from rate_limits where reset_at <= now()`);
  return rows.length;
}
