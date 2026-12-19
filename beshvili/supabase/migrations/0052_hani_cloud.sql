-- Hani reel editor (hani.beshvili.com): server-side AI usage log, written only by the hani-ai Edge Function.
-- RLS is on with no policies, so the public API cannot read or write them.
create table if not exists public.hani_ai_calls (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  ip_hash text not null,
  kind text not null default 'json'
);
create index if not exists hani_ai_calls_ip_time on public.hani_ai_calls (ip_hash, created_at);
create index if not exists hani_ai_calls_time on public.hani_ai_calls (created_at);
alter table public.hani_ai_calls enable row level security;
