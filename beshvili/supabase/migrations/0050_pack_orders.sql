-- Ready-made pack store: orders paid through Morning (Green Invoice).
-- Only the service role (edge functions) reads or writes; no client access.
create table if not exists public.pack_orders (
  id uuid primary key default gen_random_uuid(),
  pack_id text not null check (pack_id in ('shemot','tubishvat','bundle')),
  amount numeric(10,2) not null check (amount > 0),
  name text not null,
  email text not null,
  source text,
  status text not null default 'pending' check (status in ('pending','paid','failed','needs_review','refunded')),
  checkout_url text,
  morning_doc_id text,
  morning_doc_number text,
  note text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  email_sent_at timestamptz
);
create index if not exists pack_orders_email_created on public.pack_orders (email, created_at desc);
alter table public.pack_orders enable row level security;
revoke all on public.pack_orders from anon, authenticated;

-- Private bucket for the paid PDFs. Files are reached only through signed URLs.
insert into storage.buckets (id, name, public)
values ('packs', 'packs', false)
on conflict (id) do update set public = false;
