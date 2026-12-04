# مساحة تفهمك — Masaha Tfahmak

> مساحة آمنة للفهم، الوعي، والاهتمام بنفسك. · مو لازم تكون بخير طول الوقت.

A Saudi, Arabic-first (RTL) mental-wellness **awareness** platform, built mainly for employees. At its heart is **وليف (Waleef)**, a warm AI companion. She is female, speaks natural Saudi white dialect, listens before she advises, and draws on **approved Saudi official sources only** for any factual mental-health claim.

It is **not** a clinic, a diagnostic tool, a prescription service, or an emergency service. Waleef never claims to be a clinician and never implies that a human is monitoring the chat.

---

## Quick start (local)

```bash
npm install
cp .env.example .env.local      # then fill GROQ_API_KEY, SESSION_SECRET, ADMIN_BOOTSTRAP_*
npm run dev                     # http://localhost:3000   (admin: /admin/login)
```

With `DATABASE_URL` empty, the app runs on an **embedded PGlite** database: real Postgres compiled to WASM, with pgvector, stored in `./.data/pglite`. The same SQL migrations run automatically. No Docker or external database is needed for development.

The first super-admin is created from `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` (at least 12 characters), and only if no admin exists yet. Remove these variables after the first login.

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | 96 automated tests (safety, sessions, RLS, RAG, references, chat pipeline, RBAC) |
| `npm run lint` | TypeScript strict type-check |
| `npm run test:secrets` | After `build`: fails if any server secret or key pattern is in the client bundle |
| `npm run eval:ai` | Live quality eval against a running server (dialect, one question, no diagnosis/medication, honest sourcing, female self-reference, crisis protocol) |
| `npm run db:migrate` | Apply `supabase/migrations/*.sql` to `DATABASE_URL` |
| `npm run admin:create` | Create an admin in production (`ADMIN_PASSWORD` env + args) |

---

## Architecture

```
Browser (no secrets, no conversation storage)
   │  httpOnly SameSite=Strict cookie (random 256-bit token)
   ▼
Next.js 16 server (App Router, Node runtime)
   ├─ /api/chat ── rate limit → validate → session ownership
   │      └─ runChat():
   │          1. Deterministic safety screen (Arabic/Saudi lexicon)  ← always first, model-independent
   │             └─ high/critical → fixed reviewed crisis reply + emergency card, NO model call
   │          2. Intent analysis + MSA search query (small model)  ║ optional safety classifier (can only RAISE level)
   │          3. Retrieval from APPROVED sources only (SQL-enforced)
   │          4. Prompt = base policy + Waleef persona + admin notes + mode hint + safety mode + <SOURCES>
   │          5. Streaming generation (SSE)  — late "no-sources" guard when nothing relevant was found
   │          6. Reference validation: drop invented [n] and non-approved URLs, build cards (title, publisher, page, URL, review date)
   ├─ /api/session  GET own history · DELETE = end session & hard-delete data
   ├─ /api/session/new · /api/feedback (rating+category only) · /api/public-config
   └─ /admin (server components + server actions, RBAC on every action, audit log)
          ▼
PostgreSQL / Supabase + pgvector   (RLS forced on every table; anon/authenticated denied)
          ▼
AI provider abstraction (OpenAI-compatible) → GroqCloud
```

### Key folders

```
src/lib/ai/persona.ts        Waleef: base policy + persona (identity, voice, craft, boundaries)
src/lib/ai/chat.ts           The conversation pipeline (safety → intent → RAG → generate → validate)
src/lib/ai/provider.ts       Provider abstraction, retries/backoff, timeouts, same-provider fallback, streaming
src/lib/safety/engine.ts     Deterministic safety layer (critical/high/elevated, hyperbole & negation handling)
src/lib/safety/responses.ts  Reviewed crisis templates + default emergency resources
src/lib/rag/                 Ingestion (PDF page extraction), chunking, retrieval, embeddings, reference validation
src/lib/store/               DB gateway (Postgres | PGlite), sessions, settings, analytics, content
src/lib/admin/auth.ts        Admin auth (scrypt, hashed DB sessions, lockout) + RBAC matrix
src/app/(site)/              Landing, library, tools (6), about, help & urgent help, privacy
src/app/chat/                Chat experience
src/app/admin/               Dashboard (11 sections)
supabase/migrations/         Schema + RLS policies
tests/                       Vitest suites
scripts/                     migrate, create-admin, client-secret scan, live AI eval
docs/                        Production readiness, PDPL, safety protocol
```

---

## وليف: the persona

Defined in `src/lib/ai/persona.ts`, in two layers:

1. **BASE_POLICY**: the non-negotiable boundaries from the brief. No diagnosis, no medication, no invented facts or citations, never claiming to be a professional or a monitored service, one question at a time.
2. **WALEEF_PERSONA**: who she is. «الوليف» means the close companion you are at ease with. She is a mature, educated Saudi woman who always refers to herself in the feminine ("فاهمة عليك"، "حابة أسألك"، "أنا مو طبيبة"). She addresses users in the masculine by default and switches to the feminine only when the user reveals it about themselves, never because they addressed her as «انتي». The persona also covers:
   - her voice
   - a silent thinking sequence
   - response-length rules
   - example phrasing
   - a list of banned clichés ("فكر بإيجابية"، "أنت قوي"…)
   - sourcing rules with `[n]` citations
   - the platform tools she may suggest
   - prompt-injection resistance

Admins can append extra instructions in **AI Configuration**. These are added after the persona and cannot override it.

---

## Sources policy & RAG

- Only `knowledge_sources.approval_status = 'approved'` sources are ever retrieved. This is enforced in the SQL join, not only in app code.
- Pipeline: **Upload** (PDF/TXT/MD) → page-preserving extraction → **reviewer inspects and can correct each page** → approve with an explicit confirmation → chunk (each chunk stays on one page and carries its section heading) → index.
- **Retrieval mode**: GroqCloud has no embeddings endpoint. With no `EMBEDDINGS_*` configured, retrieval uses an Arabic-normalised full-text index: letter unification, diacritic removal, light stemming, and dialect→MSA expansion. Results are scored by term coverage. When you configure an OpenAI-compatible embeddings provider (approved under the same privacy terms), chunks get pgvector embeddings and search switches to cosine similarity. The admin overview shows which mode is active.
- **No fake sources were created.** The knowledge base starts empty, and the library shows an honest empty state. Until sources are approved, Waleef says plainly that the approved sources don't cover the question and gives no unsourced facts.
- Editing an approved source's metadata or text sends it back to review, and it leaves retrieval immediately.

---

## Safety engine

- A **deterministic layer** runs on every message before any model call. It covers suicidal ideation, self-harm, immediate danger (overdose, means, location), harm to others, abuse, third-party risk, and severe distress. It handles Saudi hyperbole ("ذبحني الدوام"، "بموت من الضحك") and explicit negation.
- **High/critical** → a fixed, reviewed reply (not model-generated). It:
  - asks directly about immediate danger
  - points to 997 / 911
  - encourages the user not to stay alone and to remove means of harm
  - states honestly that nobody monitors the chat and no one is contacted
  
  An emergency card appears, and the conversation enters **safety mode** (configurable minutes), where the model gets a crisis-only instruction block.
- The optional model classifier (`GROQ_SAFETY_MODEL`) and the intent model can only **raise** the level.
- Safety events store **level + category only**: no text, no session link.
- A persistent «المساعدة العاجلة» link sits in the site header, the chat header, the tab bar, and the footer.
- ⚠️ Emergency numbers are marked **unverified** in admin until a reviewer confirms each one. All lexicon entries and templates **must be reviewed by a qualified professional before launch.**

---

## Privacy

- No registration and no personal data: no name, email, phone, employee number, IP or user-agent stored.
- The session token lives only in an `httpOnly`, `Secure`, `SameSite=Strict` cookie (`__Host-` prefix in production). The database stores only its HMAC.
- Every message read and write is scoped by **conversation id AND owning session id**, which prevents IDOR (tested).
- Conversations are kept server-side for the session lifetime only (default 24h, configurable), then purged. **End session** hard-deletes everything immediately. **New conversation** deletes the previous one. Nothing is stored in `localStorage` except an optional, explicit, device-only journal opt-in.
- The admin dashboard has **no** feature to read conversations, and no role permission for it.
- Analytics are content-free daily counters, with values under `ANALYTICS_MIN_COHORT` suppressed.
- Feedback is a rating and category only, with no free text.

See `docs/PRODUCTION.md` for PDPL preparation and the full pre-launch list.

---

## AI provider

- `AI_PROVIDER=groq`, an OpenAI-compatible interface. All calls are server-side, with timeouts, retry and backoff, quota/rate-limit detection, stream-stall detection, and graceful Arabic error messages.
- Fallback goes **only to another model on the same provider** (same data-processing terms). The provider is never switched silently.
- Models verified available to this account on **2026-12-02**: `openai/gpt-oss-120b` (default), `qwen/qwen3.8-27b` (fallback), `openai/gpt-oss-20b` (intent), `openai/gpt-oss-safeguard-20b` (optional classifier). Admin **AI Configuration** re-checks a model against `GET /models` before saving.
- **Free-tier reality:** the current Groq account allows **8,000 tokens/minute per model** and **1,000 requests/day**. Each Waleef turn uses about 3–4k tokens, so the free tier supports roughly **2 conversations per minute**. That works for development but not for any real rollout. When the limit is hit, users see a calm "busy, try again shortly" message.

---

## Deployment

### Vercel (quickest)
1. Vercel project → **Storage** → add **Neon** (or Supabase) Postgres, region **Frankfurt** to match `vercel.json` (`fra1`). This sets `DATABASE_URL` / `POSTGRES_URL` automatically.
2. Project → Settings → Environment Variables: `GROQ_API_KEY`, `SESSION_SECRET` (64 hex chars), `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD` (12+ chars). Optional: `GROQ_FALLBACK_MODEL=qwen/qwen3.8-27b`.
3. Redeploy. On first request the app applies `supabase/migrations/*.sql` itself (idempotent, advisory-locked; `AUTO_MIGRATE=0` turns this off).
4. Sign in at `/admin/login`, then delete the two `ADMIN_BOOTSTRAP_*` variables.

On Vercel the original uploaded file is not kept (read-only filesystem); the extracted, reviewed text is stored in the database, which is all retrieval needs. Rate limits are stored in Postgres, so they hold across instances.

### Any Node host

1. Provision PostgreSQL 15+ with `vector` and `pgcrypto`. Supabase works, but **verify region and data residency** first; self-hosted Supabase or an in-Kingdom Postgres is preferred.
2. `DATABASE_URL=... npm run db:migrate`. Run it as the same role the app uses (or Supabase `service_role`). Policies grant that role full access and deny `anon` and `authenticated`.
3. `DATABASE_URL=... ADMIN_PASSWORD=... npm run admin:create -- you@org.sa "Name" super_admin`
4. Set the env vars from `.env.example` in your host's secret manager. Never use a `NEXT_PUBLIC_` prefix for any secret.
5. `npm run build && npm run test:secrets && npm start`. Any Node 20+ host works. Uploads go to `UPLOAD_DIR`, so use persistent, encrypted storage.
7. Schedule `purgeExpired` (it also runs on demand every 10 minutes per instance).

Vercel or other serverless hosting is possible for the web tier, but **data residency for every component (host, DB, AI provider, logs) must be checked separately**.
