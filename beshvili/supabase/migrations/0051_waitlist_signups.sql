-- Early-signup list for products that are not built yet (demand test before building).
-- Anonymous visitors may only INSERT one row with their email; nobody can read the table
-- through the public API. Rows are read with the service role only.
create table if not exists public.waitlist_signups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  product text not null,
  email text not null,
  grade text,
  consent boolean not null default false,
  utm_source text,
  utm_campaign text,
  utm_term text
);

alter table public.waitlist_signups enable row level security;

create policy anon_insert_waitlist on public.waitlist_signups
  for insert to anon
  with check (
    product in ('gifted-stage-b')
    and consent = true
    and char_length(email) between 6 and 120
    and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and (grade is null or grade in ('b', 'g', 'd'))
    and coalesce(char_length(utm_source), 0) <= 60
    and coalesce(char_length(utm_campaign), 0) <= 60
    and coalesce(char_length(utm_term), 0) <= 80
  );

create unique index if not exists waitlist_signups_product_email
  on public.waitlist_signups (product, lower(email));

revoke all on public.waitlist_signups from anon, authenticated;
grant insert on public.waitlist_signups to anon;
