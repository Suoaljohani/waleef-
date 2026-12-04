import { NextResponse } from "next/server";
import { z } from "zod";
import { currentSession, sameOrigin, clientKey } from "@/lib/session";
import { getActiveConversation } from "@/lib/store/sessions";
import { getDb } from "@/lib/store/db";
import { track } from "@/lib/store/analytics";
import { rateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const Body = z.object({
  rating: z.number().int().min(1).max(5),
  category: z.enum(["general", "helpful", "not_helpful", "tone", "accuracy", "safety", "other"]).default("general"),
});

/** Feedback is a rating + category only. No free text, so no personal data can leak in. */
export async function POST(req: Request) {
  if (!(await sameOrigin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!(await rateLimit("fb:" + (await clientKey()), 10)).ok) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const session = await currentSession();
  const conv = session ? await getActiveConversation(session.id) : null;
  const db = await getDb();
  await db.query(`insert into feedback (conversation_id, rating, feedback_category) values ($1,$2,$3)`, [
    conv?.id ?? null,
    parsed.data.rating,
    parsed.data.category,
  ]);
  await track("feedback", 1, String(parsed.data.rating));
  return NextResponse.json({ ok: true });
}
