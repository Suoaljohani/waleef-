import "server-only";
import { getDb } from "./db";
import { config } from "@/lib/config";
import { DEFAULT_SUGGESTED_PROMPTS } from "@/lib/ai/persona";
import { DEFAULT_RESOURCES, type EmergencyResource } from "@/lib/safety/responses";

export interface AiSettings {
  model: string;
  fallbackModel: string;
  temperature: number;
  maxTokens: number;
  /** Extra admin instructions appended to (never replacing) the base policy + persona. */
  additionalInstructions: string;
  retrievalTopK: number;
  /** Lexical: fraction of query terms matched (0-1). Vector: cosine similarity (0-1). */
  retrievalMinScore: number;
  suggestedPrompts: string[];
  historyTurns: number;
}

export interface SafetySettings {
  useModelClassifier: boolean;
  customTerms: { level: "elevated" | "high" | "critical"; term: string }[];
  resources: EmergencyResource[];
  safetyModeMinutes: number;
}

export interface SystemSettings {
  sessionTtlHours: number;
  maintenanceMessage: string;
}

export const DEFAULTS = {
  ai: (): AiSettings => ({
    model: config.ai.model,
    fallbackModel: config.ai.fallbackModel,
    temperature: 0.6,
    maxTokens: 700,
    additionalInstructions: "",
    retrievalTopK: 4,
    retrievalMinScore: 0.34,
    suggestedPrompts: DEFAULT_SUGGESTED_PROMPTS,
    historyTurns: 12,
  }),
  safety: (): SafetySettings => ({
    useModelClassifier: Boolean(config.ai.safetyModel),
    customTerms: [],
    resources: DEFAULT_RESOURCES,
    safetyModeMinutes: 60,
  }),
  system: (): SystemSettings => ({
    sessionTtlHours: config.session.ttlHours,
    maintenanceMessage: "",
  }),
};

type Key = keyof typeof DEFAULTS;
type ValueOf<K extends Key> = ReturnType<(typeof DEFAULTS)[K]>;

const cache = new Map<Key, { at: number; value: unknown }>();
const TTL = 15_000;

export async function getSettings<K extends Key>(key: K): Promise<ValueOf<K>> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value as ValueOf<K>;
  const db = await getDb();
  const rows = await db.query<{ value: Partial<ValueOf<K>> }>(`select value from ai_settings where key = $1`, [key]);
  const value = { ...DEFAULTS[key](), ...(rows[0]?.value ?? {}) } as ValueOf<K>;
  cache.set(key, { at: Date.now(), value });
  return value;
}

export async function saveSettings<K extends Key>(key: K, value: ValueOf<K>, adminId: string | null) {
  const db = await getDb();
  await db.query(
    `insert into ai_settings (key, value, updated_by, updated_at) values ($1, $2::jsonb, $3, now())
     on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`,
    [key, JSON.stringify(value), adminId],
  );
  cache.delete(key);
}
