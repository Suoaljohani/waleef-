-- ═══════════════════════════════════════════════════════════════════════════
-- مساحة تفهمك — initial schema
-- Target: Supabase (PostgreSQL 15+) with pgvector. Also runs on PGlite for dev.
--
-- Security model
--   • The browser NEVER talks to the database directly. Every read/write goes
--     through server routes that authenticate the anonymous session or admin.
--   • RLS is ENABLED and FORCED on every table, and no policy grants anything to
--     the public `anon` / `authenticated` roles ⇒ PostgREST / supabase-js with
--     the anon key can read or write nothing.
--   • The server connects with a dedicated role that owns the tables
--     (or the service role on Supabase), never exposed to the client.
-- ═══════════════════════════════════════════════════════════════════════════

create extension if not exists vector;
create extension if not exists pgcrypto;

-- Supabase already has these roles; create them elsewhere so policies compile.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;

-- ───────────────────────── Admin ─────────────────────────
create table if not exists admin_roles (
  key          text primary key,
  name_ar      text not null,
  description  text not null default ''
);

insert into admin_roles (key, name_ar, description) values
  ('super_admin',        'مدير عام',         'كل الصلاحيات بما فيها إدارة المشرفين والإعدادات'),
  ('knowledge_reviewer', 'مراجع المعرفة',    'رفع المصادر الرسمية ومراجعتها واعتمادها'),
  ('content_editor',     'محرر المحتوى',     'كتابة المقالات والمواضيع الأسبوعية'),
  ('analytics_viewer',   'مطّلع التحليلات',  'عرض الإحصاءات المجمّعة فقط')
on conflict (key) do nothing;

create table if not exists admin_users (
  id             uuid primary key default gen_random_uuid(),
  email          text not null unique check (email = lower(email)),
  display_name   text not null,
  password_hash  text not null,
  roles          text[] not null default '{}',
  active         boolean not null default true,
  failed_logins  int not null default 0,
  locked_until   timestamptz,
  last_login_at  timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists admin_sessions (
  id          uuid primary key default gen_random_uuid(),
  admin_id    uuid not null references admin_users(id) on delete cascade,
  token_hash  text not null unique,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index if not exists admin_sessions_expires_idx on admin_sessions (expires_at);

-- ───────────────────── Anonymous sessions & chat ─────────────────────
-- No personal data: no name, email, phone, employee number, IP, or user agent.
create table if not exists anonymous_sessions (
  id          uuid primary key default gen_random_uuid(),
  token_hash  text not null unique,             -- SHA-256(HMAC) of the cookie token
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  ended_at    timestamptz
);
create index if not exists anonymous_sessions_expires_idx on anonymous_sessions (expires_at);

create table if not exists conversations (
  id            uuid primary key default gen_random_uuid(),
  session_id    uuid not null references anonymous_sessions(id) on delete cascade,
  safety_level  text not null default 'none' check (safety_level in ('none','elevated','high','critical')),
  safety_until  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);
create index if not exists conversations_session_idx on conversations (session_id) where deleted_at is null;

create table if not exists messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references conversations(id) on delete cascade,
  role             text not null check (role in ('user','assistant')),
  content          text not null check (char_length(content) <= 8000),
  created_at       timestamptz not null default now(),
  metadata         jsonb not null default '{}'::jsonb
);
create index if not exists messages_conversation_idx on messages (conversation_id, created_at);

-- ───────────────────────── Knowledge base ─────────────────────────
create table if not exists knowledge_sources (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null,
  publisher           text not null,
  official_url        text not null check (official_url ~* '^https://'),
  document_type       text not null default 'guide',
  publication_date    date,
  last_reviewed_at    timestamptz,
  language            text not null default 'ar',
  version             text not null default '1',
  approval_status     text not null default 'pending_review'
                      check (approval_status in ('pending_review','approved','rejected','deactivated')),
  reviewer_id         uuid references admin_users(id) on delete set null,
  review_notes        text,
  document_file_path  text,
  extracted_pages     jsonb not null default '[]'::jsonb,   -- [{page, text}]
  uploaded_by         uuid references admin_users(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists knowledge_sources_status_idx on knowledge_sources (approval_status);

create table if not exists knowledge_chunks (
  id             uuid primary key default gen_random_uuid(),
  source_id      uuid not null references knowledge_sources(id) on delete cascade,
  chunk_index    int not null,
  chunk_text     text not null,
  search_text    text not null,                 -- Arabic-normalised text for lexical retrieval
  page_number    int,
  section_title  text,
  embedding      vector,                        -- dimension depends on the configured embeddings model
  metadata       jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now()
);
create index if not exists knowledge_chunks_source_idx on knowledge_chunks (source_id);
create index if not exists knowledge_chunks_fts_idx on knowledge_chunks using gin (to_tsvector('simple', search_text));

-- ───────────────────────── Editorial content ─────────────────────────
create table if not exists article_categories (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique,
  name         text not null,
  description  text not null default '',
  sort_order   int not null default 0
);

insert into article_categories (slug, name, description, sort_order) values
  ('emotions',        'فهم المشاعر',               'نتعرف على مشاعرنا ونسمّيها بدون أحكام', 1),
  ('stress',          'التوتر والضغط',              'كيف يتكوّن الضغط وكيف نتعامل معه', 2),
  ('burnout',         'الاحتراق الوظيفي',           'علامات الإنهاك في العمل وطرق الوقاية', 3),
  ('anxiety',         'القلق',                      'فهم القلق اليومي ومتى يحتاج اهتمام أكبر', 4),
  ('sleep',           'جودة النوم',                 'علاقة النوم بالمزاج والطاقة', 5),
  ('balance',         'التوازن بين العمل والحياة',  'حدود صحية بين الدوام وحياتك', 6),
  ('relationships',   'العلاقات والتواصل',          'تواصل أوضح وعلاقات أهدأ', 7),
  ('change',          'التكيف مع التغيير',          'التعامل مع التحولات والمراحل الجديدة', 8),
  ('seeking-help',    'طلب المساعدة',               'متى وكيف نطلب الدعم المختص', 9),
  ('self-awareness',  'الوعي الذاتي',               'نقرب من أنفسنا ونفهم احتياجاتنا', 10)
on conflict (slug) do nothing;

create table if not exists articles (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  slug             text not null unique check (slug ~ '^[a-z0-9-]+$'),
  description      text not null,
  body             text not null,
  category_id      uuid not null references article_categories(id),
  source_ids       uuid[] not null default '{}',
  reading_minutes  int not null default 3,
  approval_status  text not null default 'draft' check (approval_status in ('draft','in_review','approved','rejected')),
  is_published     boolean not null default false,
  published_at     timestamptz,
  reviewed_at      timestamptz,
  reviewer_id      uuid references admin_users(id) on delete set null,
  author_id        uuid references admin_users(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint articles_publish_requires_approval check (not is_published or approval_status = 'approved')
);

create table if not exists weekly_topics (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  summary          text not null,
  body             text not null default '',
  week_start       date not null,
  article_id       uuid references articles(id) on delete set null,
  source_ids       uuid[] not null default '{}',
  approval_status  text not null default 'draft' check (approval_status in ('draft','approved','rejected')),
  is_published     boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint weekly_publish_requires_approval check (not is_published or approval_status = 'approved')
);

-- ───────────────────────── Safety, feedback, settings ─────────────────────────
-- Safety events hold NO message content and NO session link — counts only.
create table if not exists safety_events (
  id          uuid primary key default gen_random_uuid(),
  level       text not null check (level in ('elevated','high','critical')),
  categories  text[] not null default '{}',
  detector    text not null default 'deterministic',
  created_at  timestamptz not null default now()
);

create table if not exists feedback (
  id                 uuid primary key default gen_random_uuid(),
  conversation_id    uuid references conversations(id) on delete set null,
  rating             int not null check (rating between 1 and 5),
  feedback_category  text not null default 'general'
                     check (feedback_category in ('general','helpful','not_helpful','tone','accuracy','safety','other')),
  created_at         timestamptz not null default now()
);

create table if not exists ai_settings (
  key         text primary key,
  value       jsonb not null,
  updated_by  uuid references admin_users(id) on delete set null,
  updated_at  timestamptz not null default now()
);

create table if not exists audit_logs (
  id           uuid primary key default gen_random_uuid(),
  actor_id     uuid references admin_users(id) on delete set null,
  actor_email  text,
  action       text not null,
  target_type  text,
  target_id    text,
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on audit_logs (created_at desc);

create table if not exists aggregated_analytics (
  day        date not null,
  metric     text not null,
  dimension  text not null default '',
  value      bigint not null default 0,
  primary key (day, metric, dimension)
);

-- ───────────────────────── Row Level Security ─────────────────────────
do $$
declare t text;
begin
  foreach t in array array[
    'admin_roles','admin_users','admin_sessions','anonymous_sessions','conversations','messages',
    'knowledge_sources','knowledge_chunks','article_categories','articles','weekly_topics',
    'safety_events','feedback','ai_settings','audit_logs','aggregated_analytics'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('revoke all on table %I from anon, authenticated', t);
    -- Explicit deny-all policy for the public API roles (documentation + defence in depth).
    execute format('drop policy if exists %I on %I', 'deny_public_' || t, t);
    execute format(
      'create policy %I on %I as restrictive for all to anon, authenticated using (false) with check (false)',
      'deny_public_' || t, t);
    -- The application server role (table owner / service role) gets full access.
    execute format('drop policy if exists %I on %I', 'server_all_' || t, t);
    execute format('create policy %I on %I for all to current_user using (true) with check (true)',
      'server_all_' || t, t);
  end loop;
end $$;

-- Audit logs are append-only for everyone, including the application role.
create or replace function audit_logs_block_mutation() returns trigger language plpgsql as $$
begin
  raise exception 'audit_logs is append-only';
end $$;
drop trigger if exists audit_logs_no_update on audit_logs;
create trigger audit_logs_no_update before update or delete on audit_logs
  for each row execute function audit_logs_block_mutation();

create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now());
alter table schema_migrations enable row level security;
revoke all on table schema_migrations from anon, authenticated;
