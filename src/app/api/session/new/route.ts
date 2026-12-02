import { NextResponse } from "next/server";
import { currentSession, sameOrigin } from "@/lib/session";
import { startNewConversation } from "@/lib/store/sessions";

export const dynamic = "force-dynamic";

/** New conversation: deletes the previous conversation's messages for this session. */
export async function POST() {
  if (!(await sameOrigin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const session = await currentSession();
  if (session) await startNewConversation(session.id);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
