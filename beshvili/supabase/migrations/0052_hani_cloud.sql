-- Hani reel editor (hani.beshvili.com): server-side AI usage log + Instagram connections.
-- Both tables are read and written only by the hani-ai / hani-ig Edge Functions (service role).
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

create table if not exists public.hani_ig_accounts (
  key_hash text primary key,              -- sha256 of the device key kept in the app's localStorage
  ig_user_id text not null,
  username text,
  account_type text,
  access_token text not null,             -- long-lived Instagram token (60 days, refreshed on use)
  token_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.hani_ig_accounts enable row level security;

create table if not exists public.hani_ig_posts (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  key_hash text not null,
  ig_user_id text not null,
  container_id text,
  media_id text,
  permalink text,
  storage_path text,
  status text not null default 'uploading'
);
alter table public.hani_ig_posts enable row level security;

-- Private bucket for finished reels on their way to Instagram (Instagram fetches them by signed URL).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hani-reels', 'hani-reels', false, 104857600, array['video/mp4'])
on conflict (id) do nothing;

-- Instagram login handshake: the OAuth state (CSRF) and a one-time claim secret. The token waits here
-- until the browser that finished the login claims it with that secret (no link-phishing of tokens).
create table if not exists public.hani_ig_pending (
  state text primary key,
  claim text,
  ig_user_id text,
  username text,
  account_type text,
  access_token text,
  token_expires_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.hani_ig_pending enable row level security;
