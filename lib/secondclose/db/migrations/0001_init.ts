// SecondClose tables live in their own Postgres schema. Supabase's public API
// only exposes the `public` schema, and row level security is on with no
// policies, so only the server's own connection can read any of this.
const sql = `
create schema if not exists secondclose;

create table secondclose.settings (
  key text primary key,
  value jsonb not null,
  updated_by text,
  updated_at timestamptz not null default now()
);
-- Outbound texting starts off. Someone has to turn it on in the dashboard.
insert into secondclose.settings (key, value) values ('outbound_enabled', 'false'::jsonb);

create table secondclose.evaluations (
  id uuid primary key default gen_random_uuid(),
  location_id text not null,
  contact_id text not null,
  dedupe_key text not null,
  appointment_id text,
  calendar_id text,
  appointment_start timestamptz,
  salesperson_id text,
  salesperson_name text,
  customer_first_name text,
  customer_last_initial text,
  dog_name text,
  mode text not null check (mode in ('DRY_RUN','APPROVAL_REQUIRED','AUTOMATIC')),
  status text not null default 'received' check (status in
    ('received','processing','needs_review','pending_approval','approved','closed','suppressed','failed')),
  classification text check (classification in
    ('completed_unsold','completed_sold','callback_requested','interrupted_evaluation','rescheduled',
     'existing_customer_support','general_inquiry','do_not_contact','insufficient_information')),
  confidence double precision,
  program_id text,
  eligible boolean not null default false,
  review_reasons jsonb not null default '[]'::jsonb,
  call_ended_at timestamptz,
  purchase_status text not null default 'unchecked' check (purchase_status in
    ('unchecked','none','purchased','prior_customer','unknown')),
  purchase_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id, dedupe_key)
);
create index evaluations_status_idx on secondclose.evaluations (status, created_at desc);
create index evaluations_contact_idx on secondclose.evaluations (contact_id);

-- One row per call. Several calls can belong to one evaluation.
create table secondclose.call_events (
  id uuid primary key default gen_random_uuid(),
  call_key text not null unique,
  evaluation_id uuid references secondclose.evaluations(id) on delete set null,
  segment_index integer not null default 1,
  location_id text not null,
  contact_id text not null,
  message_id text,
  direction text,
  duration_seconds integer,
  started_at timestamptz,
  ended_at timestamptz,
  ended_at_source text,
  salesperson_id text,
  transcript_enc text,
  transcript_source text,
  transcript_expires_at timestamptz,
  status text not null default 'received' check (status in ('received','processing','processed','ignored','failed','deleted')),
  status_reason text,
  claimed_at timestamptz,
  workflow_run_id text,
  delivery_count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index call_events_evaluation_idx on secondclose.call_events (evaluation_id);
create index call_events_transcript_idx on secondclose.call_events (transcript_expires_at) where transcript_enc is not null;

-- Which model and prompt version produced what.
create table secondclose.ai_runs (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid references secondclose.evaluations(id) on delete cascade,
  operation text not null check (operation in ('analysis','copy')),
  provider text not null,
  model text not null,
  prompt_version text not null,
  schema_version text not null,
  status text not null check (status in ('succeeded','failed','rejected')),
  error_code text,
  input_tokens integer,
  output_tokens integer,
  latency_ms integer,
  created_at timestamptz not null default now()
);

-- INTERNAL ONLY. Objections, evidence and confidence. The public page never queries this table.
create table secondclose.analyses (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references secondclose.evaluations(id) on delete cascade,
  ai_run_id uuid references secondclose.ai_runs(id) on delete set null,
  version integer not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  unique (evaluation_id, version)
);

-- Customer-facing copy, as structured fields. Never HTML.
create table secondclose.generated_content (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references secondclose.evaluations(id) on delete cascade,
  ai_run_id uuid references secondclose.ai_runs(id) on delete set null,
  version integer not null,
  source text not null check (source in ('ai','edited')),
  data jsonb not null,
  created_by text,
  created_at timestamptz not null default now(),
  unique (evaluation_id, version)
);

create table secondclose.pages (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null unique references secondclose.evaluations(id) on delete cascade,
  content_id uuid not null references secondclose.generated_content(id) on delete cascade,
  token_hash text not null unique,
  token_enc text not null,
  status text not null default 'draft' check (status in ('draft','active','revoked')),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table secondclose.approved_media (
  id text primary key,
  kind text not null check (kind in ('before_after','testimonial_video','review')),
  data jsonb not null,
  active boolean not null default true,
  synced_at timestamptz not null default now()
);

-- One recap text per evaluation, enforced here and not only in code.
create table secondclose.messages (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references secondclose.evaluations(id) on delete cascade,
  kind text not null default 'recap_sms',
  status text not null default 'draft' check (status in
    ('draft','scheduled','sending','sent','ambiguous','failed','held','suppressed','simulated')),
  body text not null,
  dry_run boolean not null,
  send_at timestamptz not null,
  approved_by text,
  approved_at timestamptz,
  -- A person checked that this customer has not bought, when the API could not say.
  purchase_confirmed boolean not null default false,
  attempts integer not null default 0,
  claim_id uuid,
  claimed_at timestamptz,
  reconcile_checks integer not null default 0,
  provider_message_id text unique,
  conversation_id text,
  provider_status text,
  status_reason text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (evaluation_id, kind)
);
create index messages_status_idx on secondclose.messages (status, send_at);

create table secondclose.message_events (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references secondclose.messages(id) on delete cascade,
  status text not null,
  detail text,
  created_at timestamptz not null default now()
);

create table secondclose.engagement_events (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references secondclose.pages(id) on delete cascade,
  session_id text not null,
  type text not null check (type in ('page_view','primary_cta','secondary_cta','video_play','faq_open','next_step')),
  value text not null default '',
  created_at timestamptz not null default now(),
  unique (page_id, session_id, type, value)
);

create table secondclose.conversion_events (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references secondclose.evaluations(id) on delete cascade,
  transaction_id text not null unique,
  amount_cents integer not null,
  currency text not null default 'USD',
  product text,
  occurred_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create table secondclose.processing_errors (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid references secondclose.evaluations(id) on delete cascade,
  call_event_id uuid references secondclose.call_events(id) on delete cascade,
  stage text not null,
  code text not null,
  message text not null,
  retryable boolean not null default true,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create table secondclose.audit_log (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid,
  actor text not null,
  action text not null,
  detail text,
  created_at timestamptz not null default now()
);

-- Field names, types and lengths of received webhooks. Never values.
create table secondclose.webhook_shapes (
  id uuid primary key default gen_random_uuid(),
  shape jsonb not null,
  accepted boolean not null,
  reason text,
  created_at timestamptz not null default now()
);

do $$
declare t record; r text;
begin
  for t in select tablename from pg_tables where schemaname = 'secondclose' loop
    execute format('alter table secondclose.%I enable row level security', t.tablename);
  end loop;
  -- Supabase's browser-facing roles. They do not exist on plain Postgres.
  foreach r in array array['anon','authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on schema secondclose from %I', r);
      execute format('revoke all on all tables in schema secondclose from %I', r);
    end if;
  end loop;
end $$;
`;
export default sql;
