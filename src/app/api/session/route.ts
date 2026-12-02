import { NextResponse } from "next/server";
import { clearSessionCookie, currentSession, sameOrigin } from "@/lib/session";
import { endSession, getActiveConversation, getMessages } from "@/lib/store/sessions";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };

/** Returns the caller's own active conversation (cookie-scoped). Nothing else is reachable. */
export async function GET() {
  const session = await currentSession();
  if (!session) return NextResponse.json({ active: false, messages: [] }, { headers: noStore });
  const conv = await getActiveConversation(session.id);
  const messages = conv ? await getMessages(session.id, conv.id) : [];
  return NextResponse.json(
    {
      active: true,
      expiresAt: session.expires_at,
      messages: messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        references: (m.metadata.references as unknown[]) ?? [],
        showResources: Boolean(m.metadata.showResources),
      })),
    },
    { headers: noStore },
  );
}

/** End session & clear data: hard-deletes the session, its conversations and messages. */
export async function DELETE() {
  if (!(await sameOrigin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const session = await currentSession();
  if (session) await endSession(session.id);
  await clearSessionCookie();
  return NextResponse.json({ ok: true }, { headers: noStore });
}
