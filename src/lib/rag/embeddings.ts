import "server-only";
import { config, embeddingsEnabled } from "@/lib/config";

/**
 * Optional OpenAI-compatible embeddings client. GroqCloud does not offer an
 * embeddings endpoint, so this is disabled unless EMBEDDINGS_* are configured
 * with a provider approved under the same privacy requirements. When disabled,
 * retrieval uses Arabic-normalised lexical search (honestly reported in admin).
 */
export async function embed(texts: string[]): Promise<number[][] | null> {
  if (!embeddingsEnabled() || texts.length === 0) return null;
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 32) {
    const batch = texts.slice(i, i + 32);
    const res = await fetch(`${config.embeddings.baseUrl}/embeddings`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.embeddings.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: config.embeddings.model, input: batch }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`Embeddings request failed (${res.status})`);
    const data = (await res.json()) as { data: { embedding: number[]; index: number }[] };
    for (const d of data.data.sort((a, b) => a.index - b.index)) out.push(d.embedding);
  }
  return out;
}

export const toVectorLiteral = (v: number[]) => `[${v.map((x) => (Number.isFinite(x) ? x : 0)).join(",")}]`;
