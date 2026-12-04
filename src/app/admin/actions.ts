"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { headers } from "next/headers";
import { assertPermission, login, logout, setAdminCookie, ROLES, type Role } from "@/lib/admin/auth";
import { getDb } from "@/lib/store/db";
import { audit } from "@/lib/store/analytics";
import { extractPages } from "@/lib/rag/ingest";
import { rebuildChunks } from "@/lib/rag/knowledge";
import { getSettings, saveSettings } from "@/lib/store/settings";
import { readingMinutes } from "@/lib/store/content";
import { hashKey, hashPassword, isUuid } from "@/lib/crypto";
import { rateLimit } from "@/lib/rateLimit";
import { getProvider, ProviderError } from "@/lib/ai/provider";
import { screenMessage } from "@/lib/safety/engine";

export type ActionState = { ok?: boolean; error?: string; message?: string; data?: unknown } | null;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const fail = (error: string): ActionState => ({ error });

/* ─────────────────────────── Auth ─────────────────────────── */

export async function loginAction(_: ActionState, form: FormData): Promise<ActionState> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "local";
  if (!(await rateLimit("admin-login:" + hashKey(ip), 8, 15 * 60_000)).ok) return fail("محاولات كثيرة. حاول بعد ١٥ دقيقة.");
  const email = str(form, "email");
  const password = String(form.get("password") ?? "");
  if (!email || !password) return fail("أدخل البريد وكلمة المرور.");
  const r = await login(email, password);
  if (!r.ok) return fail(r.reason === "locked" ? "الحساب مقفل مؤقتاً بسبب محاولات فاشلة. حاول لاحقاً." : "بيانات الدخول غير صحيحة.");
  await setAdminCookie(r.token);
  redirect("/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin/login");
}

/* ─────────────────────── Knowledge sources ─────────────────────── */

const SourceMeta = z.object({
  title: z.string().min(3).max(300),
  publisher: z.string().min(2).max(200),
  official_url: z.string().url().max(600).refine((u) => u.startsWith("https://"), "يجب أن يبدأ الرابط بـ https://"),
  document_type: z.string().min(2).max(60),
  publication_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")),
  language: z.enum(["ar", "en"]),
  version: z.string().min(1).max(40),
});

function metaFrom(form: FormData) {
  return SourceMeta.safeParse({
    title: str(form, "title"),
    publisher: str(form, "publisher"),
    official_url: str(form, "official_url"),
    document_type: str(form, "document_type") || "guide",
    publication_date: str(form, "publication_date"),
    language: str(form, "language") || "ar",
    version: str(form, "version") || "1",
  });
}

export async function uploadSourceAction(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertPermission("knowledge:upload");
  const meta = metaFrom(form);
  if (!meta.success) return fail("تحقق من البيانات: " + meta.error.issues.map((i) => i.message).join("، "));
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("أرفق ملف الوثيقة الرسمية.");
  let extracted;
  try {
    extracted = await extractPages(file);
  } catch (e) {
    return fail((e as Error).message);
  }
  const db = await getDb();
  const m = meta.data;
  const rows = await db.query<{ id: string }>(
    `insert into knowledge_sources (title, publisher, official_url, document_type, publication_date, language, version,
       approval_status, document_file_path, extracted_pages, uploaded_by)
     values ($1,$2,$3,$4,$5,$6,$7,'pending_review',$8,$9::jsonb,$10) returning id`,
    [m.title, m.publisher, m.official_url, m.document_type, m.publication_date || null, m.language, m.version,
      extracted.storedPath, JSON.stringify(extracted.pages), admin.id],
  );
  await audit(admin, "source.upload", "knowledge_source", rows[0].id, { pages: extracted.pages.length, title: m.title });
  redirect(`/admin/sources/${rows[0].id}`);
}

export async function updateSourceMetaAction(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertPermission("knowledge:upload");
  const id = str(form, "id");
  if (!isUuid(id)) return fail("معرّف غير صالح");
  const meta = metaFrom(form);
  if (!meta.success) return fail("تحقق من البيانات: " + meta.error.issues.map((i) => i.message).join("، "));
  const m = meta.data;
  const db = await getDb();
  // Editing metadata of an approved source sends it back to review (re-approval required).
  await db.query(
    `update knowledge_sources set title=$2, publisher=$3, official_url=$4, document_type=$5, publication_date=$6, language=$7, version=$8,
       approval_status = case when approval_status = 'approved' then 'pending_review' else approval_status end, updated_at = now()
     where id = $1`,
    [id, m.title, m.publisher, m.official_url, m.document_type, m.publication_date || null, m.language, m.version],
  );
  await rebuildChunks(id); // removes chunks if no longer approved
  await audit(admin, "source.update_meta", "knowledge_source", id);
  revalidatePath(`/admin/sources/${id}`);
  return { ok: true, message: "تم الحفظ. إذا كان المصدر معتمداً فقد أُعيد للمراجعة." };
}

export async function updateExtractedTextAction(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertPermission("knowledge:review");
  const id = str(form, "id");
  if (!isUuid(id)) return fail("معرّف غير صالح");
  const page = Number(form.get("page"));
  const text = String(form.get("text") ?? "").slice(0, 100_000);
  const db = await getDb();
  const rows = await db.query<{ extracted_pages: { page: number; text: string }[] }>(`select extracted_pages from knowledge_sources where id=$1`, [id]);
  if (!rows[0]) return fail("غير موجود");
  const pages = rows[0].extracted_pages.map((p) => (p.page === page ? { ...p, text } : p));
  await db.query(
    `update knowledge_sources set extracted_pages=$2::jsonb, approval_status = case when approval_status='approved' then 'pending_review' else approval_status end, updated_at=now() where id=$1`,
    [id, JSON.stringify(pages)],
  );
  await rebuildChunks(id);
  await audit(admin, "source.edit_text", "knowledge_source", id, { page });
  revalidatePath(`/admin/sources/${id}`);
  return { ok: true, message: `تم حفظ تصحيح الصفحة ${page}.` };
}

export async function reviewSourceAction(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertPermission("knowledge:review");
  const id = str(form, "id");
  const decision = str(form, "decision");
  const notes = str(form, "notes").slice(0, 2000);
  if (!isUuid(id)) return fail("معرّف غير صالح");
  if (!["approved", "rejected", "deactivated", "pending_review"].includes(decision)) return fail("قرار غير صالح");
  if (decision === "approved" && form.get("confirm") !== "on") return fail("أكّد أنك راجعت النص المستخرج وأن المصدر رسمي.");
  const db = await getDb();
  await db.query(
    `update knowledge_sources set approval_status=$2, review_notes=$3, reviewer_id=$4,
       last_reviewed_at = case when $2 = 'approved' then now() else last_reviewed_at end, updated_at=now() where id=$1`,
    [id, decision, notes || null, admin.id],
  );
  const r = await rebuildChunks(id);
  await audit(admin, `source.${decision}`, "knowledge_source", id, { chunks: r.chunks, embedded: r.embedded });
  revalidatePath("/admin/sources");
  revalidatePath(`/admin/sources/${id}`);
  const labels: Record<string, string> = { approved: "تم الاعتماد", rejected: "تم الرفض", deactivated: "تم إيقاف المصدر", pending_review: "أُعيد للمراجعة" };
  return { ok: true, message: `${labels[decision]}. ${decision === "approved" ? `فُهرس ${r.chunks} مقطع${r.embedded ? " مع التضمينات" : " (بحث نصّي)"}.` : "أُزيلت المقاطع من الاسترجاع."}` };
}

export async function rebuildSourceAction(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertPermission("knowledge:review");
  const id = str(form, "id");
  if (!isUuid(id)) return fail("معرّف غير صالح");
  const r = await rebuildChunks(id);
  await audit(admin, "source.rebuild", "knowledge_source", id, r);
  revalidatePath(`/admin/sources/${id}`);
  return { ok: true, message: `أُعيد بناء ${r.chunks} مقطع${r.embedded ? " مع التضمينات" : " (بحث نصّي)"}.` };
}

/* ─────────────────────────── Articles ─────────────────────────── */

const ArticleInput = z.object({
  title: z.string().min(3).max(200),
  slug: z.string().regex(/^[a-z0-9-]{3,120}$/, "الرابط المختصر: حروف إنجليزية صغيرة وأرقام وشرطات فقط"),
  description: z.string().min(10).max(400),
  body: z.string().min(50).max(40_000),
  category_id: z.string().uuid(),
  source_ids: z.array(z.string().uuid()).max(10),
});

export async function saveArticleAction(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertPermission("content:write");
  const id = str(form, "id");
  const parsed = ArticleInput.safeParse({
    title: str(form, "title"),
    slug: str(form, "slug"),
    description: str(form, "description"),
    body: String(form.get("body") ?? "").trim(),
    category_id: str(form, "category_id"),
    source_ids: form.getAll("source_ids").map(String),
  });
  if (!parsed.success) return fail(parsed.error.issues.map((i) => i.message).join("، "));
  const a = parsed.data;
  const db = await getDb();
  // Only approved sources can be attached.
  const ok = await db.query<{ id: string }>(`select id from knowledge_sources where id = any($1::uuid[]) and approval_status='approved'`, [a.source_ids]);
  if (ok.length !== a.source_ids.length) return fail("بعض المصادر المختارة غير معتمدة.");
  try {
    if (isUuid(id)) {
      // Any edit unpublishes and returns the article to draft: it must be re-reviewed.
      await db.query(
        `update articles set title=$2, slug=$3, description=$4, body=$5, category_id=$6, source_ids=$7::uuid[], reading_minutes=$8,
           approval_status='draft', is_published=false, updated_at=now() where id=$1`,
        [id, a.title, a.slug, a.description, a.body, a.category_id, a.source_ids, readingMinutes(a.body)],
      );
      await audit(admin, "article.update", "article", id);
      revalidatePath(`/admin/articles/${id}`);
      return { ok: true, message: "تم الحفظ كمسودة. يحتاج مراجعة قبل النشر." };
    }
    const rows = await db.query<{ id: string }>(
      `insert into articles (title, slug, description, body, category_id, source_ids, reading_minutes, author_id)
       values ($1,$2,$3,$4,$5,$6::uuid[],$7,$8) returning id`,
      [a.title, a.slug, a.description, a.body, a.category_id, a.source_ids, readingMinutes(a.body), admin.id],
    );
    await audit(admin, "article.create", "article", rows[0].id);
    redirect(`/admin/articles/${rows[0].id}`);
  } catch (e) {
    if ((e as Error).message?.includes("duplicate")) return fail("الرابط المختصر مستخدم.");
    throw e;
  }
}

export async function articleWorkflowAction(_: ActionState, form: FormData): Promise<ActionState> {
  const id = str(form, "id");
  const step = str(form, "step");
  if (!isUuid(id)) return fail("معرّف غير صالح");
  const db = await getDb();
  const rows = await db.query<{ source_ids: string[]; approval_status: string }>(`select source_ids, approval_status from articles where id=$1`, [id]);
  const art = rows[0];
  if (!art) return fail("غير موجود");

  let admin;
  switch (step) {
    case "submit":
      admin = await assertPermission("content:write");
      await db.query(`update articles set approval_status='in_review', updated_at=now() where id=$1`, [id]);
      break;
    case "approve": {
      admin = await assertPermission("content:publish");
      if (!art.source_ids.length) return fail("لا يمكن اعتماد مقالة بدون مصدر رسمي معتمد واحد على الأقل.");
      await db.query(`update articles set approval_status='approved', reviewed_at=now(), reviewer_id=$2, updated_at=now() where id=$1`, [id, admin.id]);
      break;
    }
    case "reject":
      admin = await assertPermission("content:publish");
      await db.query(`update articles set approval_status='rejected', is_published=false, updated_at=now() where id=$1`, [id]);
      break;
    case "publish":
      admin = await assertPermission("content:publish");
      if (art.approval_status !== "approved") return fail("يجب اعتماد المقالة قبل النشر.");
      await db.query(`update articles set is_published=true, published_at=coalesce(published_at, now()), updated_at=now() where id=$1`, [id]);
      break;
    case "unpublish":
      admin = await assertPermission("content:publish");
      await db.query(`update articles set is_published=false, updated_at=now() where id=$1`, [id]);
      break;
    default:
      return fail("إجراء غير معروف");
  }
  await audit(admin, `article.${step}`, "article", id);
  revalidatePath(`/admin/articles/${id}`);
  revalidatePath("/library");
  return { ok: true, message: "تم." };
}

/* ─────────────────────────── Weekly topics ─────────────────────────── */

export async function saveWeeklyAction(_: ActionState, form: FormData): Promise<ActionState> {
  const id = str(form, "id");
  const step = str(form, "step") || "save";
  const db = await getDb();
  if (step === "save") {
    const admin = await assertPermission("weekly:write");
    const parsed = z
      .object({
        title: z.string().min(3).max(200),
        summary: z.string().min(10).max(600),
        week_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        article_id: z.string().uuid().or(z.literal("")),
      })
      .safeParse({ title: str(form, "title"), summary: str(form, "summary"), week_start: str(form, "week_start"), article_id: str(form, "article_id") });
    if (!parsed.success) return fail(parsed.error.issues.map((i) => i.message).join("، "));
    const w = parsed.data;
    if (isUuid(id)) {
      await db.query(`update weekly_topics set title=$2, summary=$3, week_start=$4, article_id=$5, approval_status='draft', is_published=false, updated_at=now() where id=$1`, [
        id, w.title, w.summary, w.week_start, w.article_id || null,
      ]);
    } else {
      await db.query(`insert into weekly_topics (title, summary, week_start, article_id) values ($1,$2,$3,$4)`, [w.title, w.summary, w.week_start, w.article_id || null]);
    }
    await audit(admin, "weekly.save", "weekly_topic", id || "new");
  } else {
    const admin = await assertPermission("content:publish");
    if (!isUuid(id)) return fail("معرّف غير صالح");
    if (step === "approve") await db.query(`update weekly_topics set approval_status='approved' where id=$1`, [id]);
    else if (step === "publish") {
      const r = await db.query<{ approval_status: string }>(`select approval_status from weekly_topics where id=$1`, [id]);
      if (r[0]?.approval_status !== "approved") return fail("يجب الاعتماد قبل النشر.");
      await db.query(`update weekly_topics set is_published=true where id=$1`, [id]);
    } else if (step === "unpublish") await db.query(`update weekly_topics set is_published=false where id=$1`, [id]);
    else return fail("إجراء غير معروف");
    await audit(admin, `weekly.${step}`, "weekly_topic", id);
  }
  revalidatePath("/admin/weekly");
  revalidatePath("/");
  return { ok: true, message: "تم." };
}

/* ─────────────────────────── AI configuration ─────────────────────────── */

export async function saveAiSettingsAction(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertPermission("ai:config");
  const parsed = z
    .object({
      model: z.string().min(2).max(120),
      fallbackModel: z.string().max(120),
      temperature: z.coerce.number().min(0).max(1.2),
      maxTokens: z.coerce.number().int().min(150).max(2000),
      additionalInstructions: z.string().max(4000),
      retrievalTopK: z.coerce.number().int().min(1).max(8),
      retrievalMinScore: z.coerce.number().min(0.05).max(0.95),
      historyTurns: z.coerce.number().int().min(2).max(30),
      suggestedPrompts: z.array(z.string().min(2).max(120)).min(1).max(8),
    })
    .safeParse({
      model: str(form, "model"),
      fallbackModel: str(form, "fallbackModel"),
      temperature: str(form, "temperature"),
      maxTokens: str(form, "maxTokens"),
      additionalInstructions: str(form, "additionalInstructions"),
      retrievalTopK: str(form, "retrievalTopK"),
      retrievalMinScore: str(form, "retrievalMinScore"),
      historyTurns: str(form, "historyTurns"),
      suggestedPrompts: str(form, "suggestedPrompts").split("\n").map((s) => s.trim()).filter(Boolean),
    });
  if (!parsed.success) return fail(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("، "));
  // Verify models exist on the configured provider before saving (no hard-coded assumptions).
  try {
    const models = await getProvider().listModels();
    for (const m of [parsed.data.model, parsed.data.fallbackModel].filter(Boolean)) {
      if (models.length && !models.includes(m)) return fail(`النموذج «${m}» غير متاح لحساب المزوّد الحالي.`);
    }
  } catch {
    return fail("تعذّر التحقق من توفر النموذج لدى المزوّد. لم يتم الحفظ.");
  }
  const before = await getSettings("ai");
  await saveSettings("ai", parsed.data, admin.id);
  await audit(admin, "ai.settings", "ai_settings", "ai", {
    changed: Object.keys(parsed.data).filter((k) => JSON.stringify(parsed.data[k as keyof typeof parsed.data]) !== JSON.stringify(before[k as keyof typeof before])),
  });
  revalidatePath("/admin/ai");
  return { ok: true, message: "تم حفظ الإعدادات." };
}

/** Test conversation for admins. Not stored anywhere. */
export async function testChatAction(_: ActionState, form: FormData): Promise<ActionState> {
  await assertPermission("ai:config");
  const message = str(form, "message").slice(0, 2000);
  if (!message) return fail("اكتب رسالة للاختبار.");
  const { runChat } = await import("@/lib/ai/chat");
  const gen = runChat({ conversation: { id: "test", session_id: "test", safety_level: "none", safety_until: null }, history: [], userText: message });
  let text = "";
  let meta: unknown = null;
  let refs: unknown = [];
  for await (const ev of gen) {
    if (ev.type === "meta") meta = ev;
    if (ev.type === "final") { text = ev.text; refs = ev.references; }
    if (ev.type === "error") return fail(ev.message);
  }
  return { ok: true, data: { text, meta, refs } };
}

export async function listModelsAction(): Promise<ActionState> {
  await assertPermission("ai:config");
  try {
    return { ok: true, data: await getProvider().listModels() };
  } catch (e) {
    return fail(e instanceof ProviderError ? e.message : "تعذّر جلب النماذج");
  }
}

/* ─────────────────────────── Safety configuration ─────────────────────────── */

export async function saveSafetySettingsAction(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertPermission("safety:config");
  const resources = [0, 1, 2, 3, 4, 5]
    .map((i) => ({
      id: str(form, `r${i}_id`) || `r${i}`,
      name: str(form, `r${i}_name`),
      number: str(form, `r${i}_number`),
      description: str(form, `r${i}_description`),
      kind: (str(form, `r${i}_kind`) === "guidance" ? "guidance" : "emergency") as "guidance" | "emergency",
      verified: form.get(`r${i}_verified`) === "on",
    }))
    .filter((r) => r.name && r.number);
  if (!resources.length) return fail("يجب وجود رقم طوارئ واحد على الأقل.");
  if (resources.some((r) => !/^[0-9+ -]{3,20}$/.test(r.number))) return fail("صيغة رقم غير صالحة.");
  const terms = str(form, "customTerms")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [lvl, ...rest] = l.split(":");
      const level = (["elevated", "high", "critical"].includes(lvl.trim()) ? lvl.trim() : "high") as "elevated" | "high" | "critical";
      return { level, term: (rest.length ? rest.join(":") : lvl).trim().slice(0, 80) };
    })
    .slice(0, 200);
  const value = {
    useModelClassifier: form.get("useModelClassifier") === "on",
    customTerms: terms,
    resources,
    safetyModeMinutes: Math.min(240, Math.max(10, Number(str(form, "safetyModeMinutes")) || 60)),
  };
  await saveSettings("safety", value, admin.id);
  await audit(admin, "safety.settings", "ai_settings", "safety", { resources: resources.length, terms: terms.length });
  revalidatePath("/admin/safety");
  return { ok: true, message: "تم حفظ إعدادات السلامة." };
}

export async function testSafetyAction(_: ActionState, form: FormData): Promise<ActionState> {
  await assertPermission("safety:config");
  const s = await getSettings("safety");
  const v = screenMessage(str(form, "text"), s.customTerms);
  return { ok: true, data: v };
}

/* ─────────────────────────── System & admins ─────────────────────────── */

export async function saveSystemSettingsAction(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertPermission("system:config");
  const ttl = Number(str(form, "sessionTtlHours"));
  if (!(ttl >= 1 && ttl <= 168)) return fail("مدة الجلسة بين ١ و١٦٨ ساعة.");
  await saveSettings("system", { sessionTtlHours: ttl, maintenanceMessage: str(form, "maintenanceMessage").slice(0, 300) }, admin.id);
  await audit(admin, "system.settings", "ai_settings", "system", { sessionTtlHours: ttl });
  revalidatePath("/admin/settings");
  return { ok: true, message: "تم الحفظ. مدة الجلسة الجديدة تنطبق على الجلسات الجديدة." };
}

export async function createAdminAction(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertPermission("admins:manage");
  const email = str(form, "email").toLowerCase();
  const name = str(form, "display_name");
  const password = String(form.get("password") ?? "");
  const roles = form.getAll("roles").map(String).filter((r): r is Role => (ROLES as string[]).includes(r));
  if (!z.string().email().safeParse(email).success) return fail("بريد غير صالح");
  if (password.length < 12) return fail("كلمة المرور ١٢ حرفاً على الأقل.");
  if (!roles.length) return fail("اختر دوراً واحداً على الأقل.");
  const db = await getDb();
  try {
    await db.query(`insert into admin_users (email, display_name, password_hash, roles) values ($1,$2,$3,$4)`, [email, name || email, hashPassword(password), roles]);
  } catch {
    return fail("البريد مستخدم.");
  }
  await audit(admin, "admin.create", "admin_user", email, { roles });
  revalidatePath("/admin/settings");
  return { ok: true, message: "تمت إضافة المشرف." };
}

export async function toggleAdminAction(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await assertPermission("admins:manage");
  const id = str(form, "id");
  if (!isUuid(id) || id === admin.id) return fail("لا يمكن تعطيل حسابك.");
  const db = await getDb();
  await db.query(`update admin_users set active = not active, updated_at=now() where id=$1`, [id]);
  await db.query(`delete from admin_sessions where admin_id=$1`, [id]);
  await audit(admin, "admin.toggle", "admin_user", id);
  revalidatePath("/admin/settings");
  return { ok: true };
}
