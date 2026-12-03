import "server-only";

function num(name: string, fallback: number): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}
function str(name: string, fallback = ""): string {
  return (process.env[name] ?? fallback).trim();
}

/** Server-only configuration. Never import this from a client component. */
export const config = {
  ai: {
    provider: str("AI_PROVIDER", "groq"),
    baseUrl: str("AI_BASE_URL", "https://api.groq.com/openai/v1").replace(/\/+$/, ""),
    apiKey: str("GROQ_API_KEY"),
    model: str("GROQ_MODEL", "openai/gpt-oss-120b"),
    fallbackModel: str("GROQ_FALLBACK_MODEL"),
    utilityModel: str("GROQ_UTILITY_MODEL", "openai/gpt-oss-20b"),
    safetyModel: str("GROQ_SAFETY_MODEL"),
    timeoutMs: num("AI_TIMEOUT_MS", 30000),
    maxRetries: num("AI_MAX_RETRIES", 2),
  },
  embeddings: {
    baseUrl: str("EMBEDDINGS_BASE_URL").replace(/\/+$/, ""),
    apiKey: str("EMBEDDINGS_API_KEY"),
    model: str("EMBEDDINGS_MODEL"),
  },
  db: {
    // DATABASE_URL, or the variable Vercel's Neon/Supabase integrations create.
    url: str("DATABASE_URL") || str("POSTGRES_URL"),
    pgliteDir: str("PGLITE_DIR", "./.data/pglite"),
  },
  uploadDir: str("UPLOAD_DIR", "./.data/uploads"),
  session: {
    ttlHours: num("SESSION_TTL_HOURS", 24),
    secret: str("SESSION_SECRET"),
    adminHours: num("ADMIN_SESSION_HOURS", 8),
  },
  bootstrapAdmin: {
    email: str("ADMIN_BOOTSTRAP_EMAIL").toLowerCase(),
    password: str("ADMIN_BOOTSTRAP_PASSWORD"),
  },
  rateLimit: {
    sessionPerMin: num("RATE_LIMIT_SESSION_PER_MIN", 12),
    ipPerMin: num("RATE_LIMIT_IP_PER_MIN", 30),
  },
  analyticsMinCohort: num("ANALYTICS_MIN_COHORT", 5),
  isProd: process.env.NODE_ENV === "production",
};

export function embeddingsEnabled() {
  return Boolean(config.embeddings.baseUrl && config.embeddings.apiKey && config.embeddings.model);
}
export function aiConfigured() {
  return Boolean(config.ai.apiKey && config.ai.baseUrl && config.ai.model);
}
