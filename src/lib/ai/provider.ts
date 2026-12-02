import "server-only";
import { config } from "@/lib/config";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  model?: string;
  /** Same-provider fallback model; "" disables fallback. Defaults to env GROQ_FALLBACK_MODEL. */
  fallbackModel?: string;
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
  signal?: AbortSignal;
}

export interface Usage {
  promptTokens: number;
  completionTokens: number;
}

export type ProviderErrorKind = "not_configured" | "quota" | "rate_limited" | "timeout" | "unavailable" | "bad_request" | "model_unavailable";

export class ProviderError extends Error {
  constructor(public kind: ProviderErrorKind, message: string, public status?: number) {
    super(message);
  }
}

/** Provider-agnostic interface. Swap implementations without touching the app. */
export interface AIProvider {
  readonly id: string;
  chat(messages: ChatMessage[], opts?: ChatOptions): Promise<{ text: string; usage: Usage; model: string }>;
  chatStream(messages: ChatMessage[], opts?: ChatOptions): AsyncGenerator<string, { usage: Usage; model: string }, void>;
  listModels(): Promise<string[]>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * OpenAI-compatible Chat Completions provider (GroqCloud initially).
 * Fallback only to another model on the SAME provider/base URL — same
 * data-processing terms. It never silently switches provider.
 */
export class OpenAICompatibleProvider implements AIProvider {
  constructor(
    public readonly id: string,
    private baseUrl: string,
    private apiKey: string,
    private defaultModel: string,
    private fallbackModel: string,
    private timeoutMs: number,
    private maxRetries: number,
  ) {}

  private body(messages: ChatMessage[], opts: ChatOptions, model: string, stream: boolean) {
    const b: Record<string, unknown> = {
      model,
      messages,
      temperature: opts.temperature ?? 0.6,
      max_completion_tokens: opts.maxTokens ?? 700,
      stream,
    };
    if (stream) b.stream_options = { include_usage: true };
    if (opts.json) b.response_format = { type: "json_object" };
    // Reasoning models: keep reasoning short and out of the visible answer.
    if (/gpt-oss/.test(model)) {
      b.reasoning_effort = "low";
      b.include_reasoning = false;
    } else if (/qwen3/.test(model)) {
      b.reasoning_effort = "none";
    }
    return b;
  }

  private async request(messages: ChatMessage[], opts: ChatOptions, stream: boolean): Promise<{ res: Response; model: string }> {
    if (!this.apiKey) throw new ProviderError("not_configured", "AI provider API key is not configured");
    const primary = opts.model || this.defaultModel;
    const fb = opts.fallbackModel ?? this.fallbackModel;
    const models = fb && fb !== primary ? [primary, fb] : [primary];
    let lastErr: ProviderError | null = null;

    for (const model of models) {
      for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
        opts.signal?.addEventListener("abort", () => ctrl.abort(), { once: true });
        try {
          const res = await fetch(`${this.baseUrl}/chat/completions`, {
            method: "POST",
            headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify(this.body(messages, opts, model, stream)),
            signal: ctrl.signal,
          });
          if (res.ok) {
            clearTimeout(timer); // stream stalls are handled by the idle timeout in chatStream
            return { res, model };
          }
          clearTimeout(timer);
          const status = res.status;
          const detail = (await res.text().catch(() => "")).slice(0, 300);
          if (status === 404 || (status === 400 && /model/i.test(detail) && /(not found|decommission|does not exist|not exist)/i.test(detail))) {
            lastErr = new ProviderError("model_unavailable", `Model ${model} unavailable`, status);
            break; // try fallback model
          }
          if (status === 429) {
            const retryAfter = Number(res.headers.get("retry-after") || 0);
            const quota = /quota|per day|tokens per day|requests per day|TPD|RPD/i.test(detail);
            lastErr = new ProviderError(quota ? "quota" : "rate_limited", "Provider rate limit", status);
            if (quota || retryAfter > 8 || attempt === this.maxRetries) break;
            await sleep(Math.max(retryAfter * 1000, 500 * 2 ** attempt));
            continue;
          }
          if (status >= 500) {
            lastErr = new ProviderError("unavailable", `Provider error ${status}`, status);
            if (attempt < this.maxRetries) await sleep(400 * 2 ** attempt);
            continue;
          }
          throw new ProviderError("bad_request", `Provider rejected request (${status})`, status);
        } catch (e) {
          clearTimeout(timer);
          if (e instanceof ProviderError) throw e;
          if (opts.signal?.aborted) throw new ProviderError("timeout", "Request aborted");
          lastErr = new ProviderError((e as Error).name === "AbortError" ? "timeout" : "unavailable", "Network/timeout error");
          if (attempt < this.maxRetries) await sleep(400 * 2 ** attempt);
        }
      }
      if (lastErr && lastErr.kind === "quota") break;
    }
    throw lastErr ?? new ProviderError("unavailable", "AI provider unavailable");
  }

  async chat(messages: ChatMessage[], opts: ChatOptions = {}) {
    const { res, model } = await this.request(messages, opts, false);
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    return {
      text: (data.choices?.[0]?.message?.content ?? "").trim(),
      usage: { promptTokens: data.usage?.prompt_tokens ?? 0, completionTokens: data.usage?.completion_tokens ?? 0 },
      model,
    };
  }

  async *chatStream(messages: ChatMessage[], opts: ChatOptions = {}): AsyncGenerator<string, { usage: Usage; model: string }, void> {
    const { res, model } = await this.request(messages, opts, true);
    const usage: Usage = { promptTokens: 0, completionTokens: 0 };
    if (!res.body) throw new ProviderError("unavailable", "Empty stream");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    const idle = this.timeoutMs;
    for (;;) {
      const chunk = await Promise.race([
        reader.read(),
        sleep(idle).then(() => {
          throw new ProviderError("timeout", "Stream stalled");
        }),
      ]);
      if (chunk.done) break;
      buf += decoder.decode(chunk.value, { stream: true });
      let nl: number;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") return { usage, model };
        try {
          const j = JSON.parse(payload) as {
            choices?: { delta?: { content?: string } }[];
            usage?: { prompt_tokens?: number; completion_tokens?: number };
            x_groq?: { usage?: { prompt_tokens?: number; completion_tokens?: number } };
          };
          const u = j.usage ?? j.x_groq?.usage;
          if (u) {
            usage.promptTokens = u.prompt_tokens ?? usage.promptTokens;
            usage.completionTokens = u.completion_tokens ?? usage.completionTokens;
          }
          const delta = j.choices?.[0]?.delta?.content;
          if (delta) yield delta;
        } catch {
          /* ignore keep-alives / partial lines */
        }
      }
    }
    return { usage, model };
  }

  async listModels(): Promise<string[]> {
    if (!this.apiKey) return [];
    const res = await fetch(`${this.baseUrl}/models`, { headers: { Authorization: `Bearer ${this.apiKey}` } });
    if (!res.ok) throw new ProviderError("unavailable", `Cannot list models (${res.status})`, res.status);
    const data = (await res.json()) as { data?: { id: string }[] };
    return (data.data ?? []).map((m) => m.id).sort();
  }
}

let provider: AIProvider | null = null;

export function getProvider(): AIProvider {
  if (provider) return provider;
  const c = config.ai;
  switch (c.provider) {
    case "groq":
    case "openai-compatible":
      provider = new OpenAICompatibleProvider(c.provider, c.baseUrl, c.apiKey, c.model, c.fallbackModel, c.timeoutMs, c.maxRetries);
      return provider;
    default:
      throw new ProviderError("not_configured", `Unknown AI_PROVIDER "${c.provider}"`);
  }
}

/** For tests. */
export function __setProvider(p: AIProvider | null) {
  provider = p;
}
