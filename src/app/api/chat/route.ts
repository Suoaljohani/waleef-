import { z } from "zod";
import { config } from "@/lib/config";
import { clientKey, ensureSession, sameOrigin } from "@/lib/session";
import { addMessage, getMessages, getOrCreateConversation, setConversationSafety } from "@/lib/store/sessions";
import { getSettings } from "@/lib/store/settings";
import { track } from "@/lib/store/analytics";
import { rateLimit } from "@/lib/rateLimit";
import { runChat, type ChatEvent } from "@/lib/ai/chat";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const Body = z.object({ message: z.string().trim().min(1).max(2000) });

function json(status: number, body: unknown, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra } });
}

export async function POST(req: Request) {
  if (!(await sameOrigin())) return json(403, { error: "forbidden" });

  const ipLimit = await rateLimit("ip:" + (await clientKey()), config.rateLimit.ipPerMin);
  if (!ipLimit.ok) return json(429, { error: "rate_limited", message: "رسائل كثيرة بوقت قصير. خذ لحظة وجرّب مرة ثانية." }, { "Retry-After": String(ipLimit.retryAfter) });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(400, { error: "invalid", message: "الرسالة لازم تكون بين حرف و٢٠٠٠ حرف." });

  const session = await ensureSession();
  const sLimit = await rateLimit("s:" + session.id, config.rateLimit.sessionPerMin);
  if (!sLimit.ok) return json(429, { error: "rate_limited", message: "خلنا نهدي الإيقاع شوي، جرّب بعد لحظات." }, { "Retry-After": String(sLimit.retryAfter) });

  const system = await getSettings("system");
  if (system.maintenanceMessage) return json(503, { error: "maintenance", message: system.maintenanceMessage });

  const conversation = await getOrCreateConversation(session.id);
  const history = await getMessages(session.id, conversation.id);
  const userText = parsed.data.message;
  await addMessage(session.id, conversation.id, "user", userText);
  await track("messages_user");

  const encoder = new TextEncoder();
  const abort = new AbortController();
  req.signal.addEventListener("abort", () => abort.abort(), { once: true });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: ChatEvent) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
      const safetyCfg = await getSettings("safety");
      try {
        const gen = runChat({ conversation, history, userText }, abort.signal);
        let r = await gen.next();
        while (!r.done) {
          const ev = r.value;
          if (ev.type === "final") {
            await addMessage(session.id, conversation.id, "assistant", ev.text, {
              references: ev.references,
              showResources: ev.showResources,
              grounded: ev.grounded,
            });
            await track("messages_assistant");
          }
          send(ev);
          r = await gen.next();
        }
        if (r.value.setSafetyMode) await setConversationSafety(conversation.id, r.value.safety, safetyCfg.safetyModeMinutes);
      } catch {
        await track("api_error", 1, "internal");
        send({ type: "error", code: "internal", message: "صار خلل غير متوقع. جرّب مرة ثانية بعد شوي." });
      } finally {
        controller.close();
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
