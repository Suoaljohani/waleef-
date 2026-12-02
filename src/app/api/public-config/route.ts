import { NextResponse } from "next/server";
import { getSettings } from "@/lib/store/settings";
import { aiConfigured } from "@/lib/config";
import { approvedSourceCount } from "@/lib/rag/knowledge";

export const dynamic = "force-dynamic";

/** Public, non-sensitive configuration only. */
export async function GET() {
  const [ai, safety, system] = await Promise.all([getSettings("ai"), getSettings("safety"), getSettings("system")]);
  return NextResponse.json({
    chatAvailable: aiConfigured(),
    suggestedPrompts: ai.suggestedPrompts,
    resources: safety.resources.map(({ id, name, number, description, kind }) => ({ id, name, number, description, kind })),
    approvedSources: await approvedSourceCount(),
    sessionTtlHours: system.sessionTtlHours,
    maintenanceMessage: system.maintenanceMessage,
  });
}
