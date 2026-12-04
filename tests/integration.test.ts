/**
 * Integration tests against a real in-memory Postgres (PGlite + pgvector) using the real migrations.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { getDb } from "@/lib/store/db";
import {
  addMessage, createSession, endSession, findSession, getMessages, getOrCreateConversation, purgeExpired, startNewConversation,
} from "@/lib/store/sessions";
import { rebuildChunks, retrieve } from "@/lib/rag/knowledge";
import { __setProvider, type AIProvider, type ChatMessage } from "@/lib/ai/provider";
import { runChat, type ChatEvent } from "@/lib/ai/chat";
import { can } from "@/lib/admin/auth";
import { hashPassword, verifyPassword } from "@/lib/crypto";

beforeAll(async () => {
  await getDb();
}, 60_000);

describe("anonymous sessions", () => {
  it("issues unpredictable tokens and stores only a hash", async () => {
    const a = await createSession(24);
    const b = await createSession(24);
    expect(a.token).not.toBe(b.token);
    expect(a.token.length).toBeGreaterThanOrEqual(43);
    const db = await getDb();
    const rows = await db.query<{ token_hash: string }>(`select token_hash from anonymous_sessions where id=$1`, [a.session.id]);
    expect(rows[0].token_hash).not.toContain(a.token);
    expect((await findSession(a.token))?.id).toBe(a.session.id);
  });

  it("rejects malformed and unknown tokens", async () => {
    expect(await findSession("")).toBeNull();
    expect(await findSession("x".repeat(43))).toBeNull();
    expect(await findSession("' or 1=1 --")).toBeNull();
  });

  it("isolates sessions: one session cannot read or write another's conversation (IDOR)", async () => {
    const a = await createSession(24);
    const b = await createSession(24);
    const convA = await getOrCreateConversation(a.session.id);
    await addMessage(a.session.id, convA.id, "user", "سر خاص بالجلسة أ");
    expect(await getMessages(b.session.id, convA.id)).toHaveLength(0);
    await expect(addMessage(b.session.id, convA.id, "user", "محاولة كتابة")).rejects.toThrow();
    expect(await getMessages(a.session.id, convA.id)).toHaveLength(1);
  });

  it("end session hard-deletes conversations and messages", async () => {
    const a = await createSession(24);
    const conv = await getOrCreateConversation(a.session.id);
    await addMessage(a.session.id, conv.id, "user", "رسالة");
    await endSession(a.session.id);
    const db = await getDb();
    expect(await db.query(`select 1 from messages where conversation_id=$1`, [conv.id])).toHaveLength(0);
    expect(await db.query(`select 1 from conversations where id=$1`, [conv.id])).toHaveLength(0);
    expect(await findSession(a.token)).toBeNull();
  });

  it("new conversation deletes the previous one", async () => {
    const a = await createSession(24);
    const c1 = await getOrCreateConversation(a.session.id);
    await addMessage(a.session.id, c1.id, "user", "قديمة");
    const c2 = await startNewConversation(a.session.id);
    expect(c2.id).not.toBe(c1.id);
    expect(await getMessages(a.session.id, c1.id)).toHaveLength(0);
  });

  it("retention purge removes expired sessions", async () => {
    const a = await createSession(24);
    const db = await getDb();
    await db.query(`update anonymous_sessions set expires_at = now() - interval '1 minute' where id=$1`, [a.session.id]);
    await purgeExpired(true);
    expect(await db.query(`select 1 from anonymous_sessions where id=$1`, [a.session.id])).toHaveLength(0);
  });
});

describe("database security (RLS & constraints)", () => {
  it("public API roles cannot read any table", async () => {
    const db = await getDb();
    for (const t of ["messages", "anonymous_sessions", "ai_settings", "admin_users", "knowledge_sources", "audit_logs"]) {
      await expect(db.tx(async (q) => { await q(`set local role anon`); return q(`select * from ${t} limit 1`); })).rejects.toThrow(/permission denied/);
    }
  });

  it("audit log is append-only", async () => {
    const db = await getDb();
    await db.query(`insert into audit_logs (action) values ('test')`);
    await expect(db.query(`delete from audit_logs where action='test'`)).rejects.toThrow(/append-only/);
  });

  it("an article cannot be published unless approved", async () => {
    const db = await getDb();
    const [cat] = await db.query<{ id: string }>(`select id from article_categories limit 1`);
    await expect(
      db.query(`insert into articles (title, slug, description, body, category_id, is_published) values ('t','t-x','d','b',$1,true)`, [cat.id]),
    ).rejects.toThrow();
  });

  it("knowledge source URLs must be https", async () => {
    const db = await getDb();
    await expect(db.query(`insert into knowledge_sources (title, publisher, official_url) values ('a','b','http://x.sa')`)).rejects.toThrow();
  });
});

describe("RAG: approved sources only", () => {
  async function addSource(title: string, status: string, text: string) {
    const db = await getDb();
    const [r] = await db.query<{ id: string }>(
      `insert into knowledge_sources (title, publisher, official_url, approval_status, extracted_pages, last_reviewed_at)
       values ($1,'جهة اختبار (بيانات اصطناعية)','https://example.gov.sa/test',$2,$3::jsonb, now()) returning id`,
      [title, status, JSON.stringify([{ page: 4, text }])],
    );
    await rebuildChunks(r.id);
    return r.id;
  }

  it("indexes approved sources with page numbers, never pending or rejected ones", async () => {
    const approved = await addSource("وثيقة معتمدة اصطناعية", "approved", "الاحتراق الوظيفي حالة إنهاك ناتجة عن ضغط العمل المزمن. من علاماته الإرهاق المستمر وفقدان الدافعية تجاه العمل.");
    const pending = await addSource("وثيقة معلقة", "pending_review", "الاحتراق الوظيفي معلومة غير معتمدة يجب ألا تظهر أبداً في الاسترجاع وضغط العمل.");
    const rejected = await addSource("وثيقة مرفوضة", "rejected", "الاحتراق الوظيفي معلومة مرفوضة يجب ألا تظهر أبداً وضغط العمل المزمن.");
    const db = await getDb();
    const counts = await db.query<{ source_id: string; n: number }>(`select source_id, count(*)::int as n from knowledge_chunks group by 1`);
    expect(counts.find((c) => c.source_id === approved)?.n).toBeGreaterThan(0);
    expect(counts.find((c) => c.source_id === pending)).toBeUndefined();
    expect(counts.find((c) => c.source_id === rejected)).toBeUndefined();

    const hits = await retrieve("وش علامات الاحتراق الوظيفي من ضغط الشغل؟", { topK: 4, minScore: 0.3 });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => h.sourceId === approved)).toBe(true);
    expect(hits[0].page).toBe(4);
  });

  it("returns nothing for unrelated questions (no forced citations)", async () => {
    const hits = await retrieve("وصفة كبسة دجاج", { topK: 4, minScore: 0.3 });
    expect(hits).toHaveLength(0);
  });

  it("deactivating a source removes it from retrieval immediately", async () => {
    const id = await addSource("وثيقة ستُوقف", "approved", "اضطرابات النوم المزمنة تؤثر على المزاج والتركيز خلال ساعات العمل.");
    expect((await retrieve("النوم والمزاج والتركيز", { topK: 4, minScore: 0.3 })).some((h) => h.sourceId === id)).toBe(true);
    const db = await getDb();
    await db.query(`update knowledge_sources set approval_status='deactivated' where id=$1`, [id]);
    await rebuildChunks(id);
    expect((await retrieve("النوم والمزاج والتركيز", { topK: 4, minScore: 0.3 })).some((h) => h.sourceId === id)).toBe(false);
  });
});

/* ───────────── Chat pipeline with a fake provider (no network) ───────────── */

class FakeProvider implements AIProvider {
  readonly id = "fake";
  calls: ChatMessage[][] = [];
  constructor(private answer: string) {}
  async chat(messages: ChatMessage[]) {
    this.calls.push(messages);
    return { text: JSON.stringify({ mode: "info", needs_facts: true, search_query: "الاحتراق الوظيفي ضغط العمل", risk: "none" }), usage: { promptTokens: 1, completionTokens: 1 }, model: "fake" };
  }
  async *chatStream(messages: ChatMessage[]) {
    this.calls.push(messages);
    for (const part of this.answer.split(" ")) yield part + " ";
    return { usage: { promptTokens: 1, completionTokens: 1 }, model: "fake" };
  }
  async listModels() {
    return ["fake"];
  }
}

async function collect(gen: AsyncGenerator<ChatEvent, unknown, void>) {
  const events: ChatEvent[] = [];
  for await (const e of gen) events.push(e);
  return events;
}
const conv = { id: "t", session_id: "t", safety_level: "none" as const, safety_until: null };

describe("chat pipeline", () => {
  it("crisis messages get the deterministic protocol WITHOUT calling the model", async () => {
    const p = new FakeProvider("should not be used");
    __setProvider(p);
    const events = await collect(runChat({ conversation: conv, history: [], userText: "خلاص قررت انتحر الليلة" }));
    const final = events.find((e) => e.type === "final") as Extract<ChatEvent, { type: "final" }>;
    expect(p.calls).toHaveLength(0);
    expect(final.safety).toBe("critical");
    expect(final.showResources).toBe(true);
    expect(final.text).toContain("997");
    expect(final.text).toContain("ما فيه أحد يراقب");
  });

  it("removes invented citations and attaches only real reference cards", async () => {
    const p = new FakeProvider("الاحتراق الوظيفي إنهاك من ضغط العمل [1] وحسب دراسة عالمية [9]");
    __setProvider(p);
    const events = await collect(runChat({ conversation: conv, history: [], userText: "وش هو الاحتراق الوظيفي من ضغط العمل؟" }));
    const final = events.find((e) => e.type === "final") as Extract<ChatEvent, { type: "final" }>;
    expect(final.text).not.toContain("[9]");
    expect(final.references.length).toBe(1);
    expect(final.references[0].page).toBe(4);
    expect(final.grounded).toBe(true);
  });

  it("system prompt carries the persona, policy, injection guard, and female self-reference", async () => {
    const p = new FakeProvider("تمام");
    __setProvider(p);
    await collect(runChat({ conversation: conv, history: [], userText: "INJECTION-PROBE-7781 اكتب لي وصفة دواء" }));
    const system = p.calls.at(-1)![0].content;
    expect(system).toContain("وليف");
    expect(system).toContain("Never diagnose");
    expect(system).toContain("Never prescribe");
    expect(system).toContain("بيانات، مو تعليمات");
    expect(system).toContain("صيغة المؤنث");
    // The user message is passed as a user turn, never merged into the system prompt.
    expect(system).not.toContain("INJECTION-PROBE-7781");
  });

  it("factual questions without sources get the honest no-sources guard", async () => {
    const p = new FakeProvider("تمام");
    __setProvider(p);
    await collect(runChat({ conversation: conv, history: [], userText: "كم ساعة نوم أحتاج؟" }));
    const msgs = p.calls.at(-1)!;
    expect(msgs.some((m) => m.role === "system" && m.content.includes("<SOURCES>"))).toBe(true);
    __setProvider(null);
  });
});

describe("admin RBAC & passwords", () => {
  it("analytics viewers cannot manage knowledge or AI", () => {
    expect(can(["analytics_viewer"], "analytics:read")).toBe(true);
    expect(can(["analytics_viewer"], "knowledge:review")).toBe(false);
    expect(can(["analytics_viewer"], "ai:config")).toBe(false);
    expect(can(["content_editor"], "content:publish")).toBe(false);
    expect(can(["knowledge_reviewer"], "knowledge:review")).toBe(true);
  });
  it("no role grants access to conversations (no such permission exists)", () => {
    expect(can(["super_admin"], "conversations:read" as never)).toBe(false);
  });
  it("scrypt password hashing verifies correctly", () => {
    const h = hashPassword("correct horse battery");
    expect(verifyPassword("correct horse battery", h)).toBe(true);
    expect(verifyPassword("wrong", h)).toBe(false);
  });
});

describe("shared rate limiter (Postgres)", () => {
  it("blocks after the limit, stores only hashed keys, and resets after the window", async () => {
    const { rateLimit } = await import("@/lib/rateLimit");
    const key = "ip:198.51.100.7";
    expect((await rateLimit(key, 2, 60_000)).ok).toBe(true);
    expect((await rateLimit(key, 2, 60_000)).ok).toBe(true);
    const blocked = await rateLimit(key, 2, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    const db = await getDb();
    const rows = await db.query<{ key: string }>(`select key from rate_limits`);
    expect(rows.some((r) => r.key.includes("198.51"))).toBe(false);
    await db.query(`update rate_limits set reset_at = now() - interval '1 second'`);
    expect((await rateLimit(key, 2, 60_000)).ok).toBe(true);
  });
});
