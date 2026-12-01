-- Suivi des ouvertures de commerces autour de Rouen (registre Sirene + presse locale).
create table if not exists openings (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('sirene', 'presse')),
  external_id text not null unique,
  name text not null,
  activity text,
  naf_code text,
  address text,
  postal_code text,
  city text,
  lat double precision,
  lng double precision,
  distance_km numeric(5, 1),
  opened_on date,
  source_url text,
  summary text,
  status text not null default 'new' check (status in ('new', 'seen', 'added', 'ignored')),
  prospect_id uuid references prospects(id) on delete set null,
  found_at timestamptz not null default now()
);
create index if not exists openings_status_idx on openings (status, found_at desc);

alter table openings enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'openings' and policyname = 'members_all') then
    create policy members_all on openings for all to authenticated using (is_member()) with check (is_member());
  end if;
end $$;
grant select, insert, update, delete on openings to authenticated;
revoke all on openings from anon;
