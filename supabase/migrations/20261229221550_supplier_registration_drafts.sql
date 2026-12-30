-- One private working copy per account and supplier category.
create table public.no_supplier_registration_drafts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('dj','photographer')),
  submission_id uuid not null default gen_random_uuid(),
  revision uuid not null default gen_random_uuid(),
  fields jsonb not null check (jsonb_typeof(fields)='object' and octet_length(fields::text) <= 65536),
  primary key (owner_id,kind)
);
alter table public.no_supplier_registration_drafts enable row level security;
revoke all on public.no_supplier_registration_drafts from public, anon, authenticated;
grant select, insert, delete, update(fields,revision) on public.no_supplier_registration_drafts to authenticated;
create policy own_registration on public.no_supplier_registration_drafts
  for all to authenticated using (owner_id=(select auth.uid()))
  with check (owner_id=(select auth.uid()));
