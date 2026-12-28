-- One wedding per account. Guests receive a revocable random capability per household.
create table public.no_weddings (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  couple text not null check (length(btrim(couple)) between 1 and 100),
  event_date date not null,
  venue text not null default '' check (length(venue)<=180),
  deadline date check (deadline<=event_date),
  greeting text not null default '' check (length(greeting)<=800),
  budget integer not null default 0 check (budget>=0),
  costs jsonb not null default '[]' check(jsonb_typeof(costs)='array'),
  tasks jsonb not null default '[]' check(jsonb_typeof(tasks)='array')
);
create table public.no_guests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.no_weddings(owner_id) on delete cascade,
  token uuid unique not null default gen_random_uuid(),
  guest_name text not null check(length(btrim(guest_name)) between 1 and 100),
  seats smallint not null default 1 check(seats between 1 and 12),
  attending smallint check(attending between 0 and seats),
  note text not null default '' check(length(note)<=500),
  replied_at timestamptz,
  created_at timestamptz not null default now()
);
create index no_guests_by_owner on public.no_guests(owner_id,created_at);
alter table public.no_weddings enable row level security;
alter table public.no_guests enable row level security;
revoke all on public.no_weddings, public.no_guests from public, anon, authenticated;
grant select,insert,update,delete on public.no_weddings,public.no_guests to authenticated;
create policy wedding_owner on public.no_weddings for all to authenticated
 using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create policy guest_owner on public.no_guests for all to authenticated
 using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

-- Caller receives only this invitation. No owner ID, budget or list is returned.
create function public.no_invitation(p_token uuid, p_count integer default null, p_note text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare invitation jsonb;
begin
 if p_count is not null then
   update public.no_guests g set attending=p_count,note=coalesce(p_note,''),replied_at=now()
     from public.no_weddings w
     where g.token=p_token and g.owner_id=w.owner_id
       and p_count between 0 and g.seats
       and length(coalesce(p_note,''))<=500
       and (now() at time zone 'Europe/Oslo')::date<=coalesce(w.deadline,w.event_date);
   if not found then return null; end if;
 end if;
 select jsonb_build_object('couple',w.couple,'event_date',w.event_date,'venue',w.venue,
   'greeting',w.greeting,'deadline',coalesce(w.deadline,w.event_date),
   'guest_name',g.guest_name,'seats',g.seats,'attending',g.attending,'note',g.note,
   'closed',(now() at time zone 'Europe/Oslo')::date>coalesce(w.deadline,w.event_date))
 into invitation from public.no_weddings w join public.no_guests g using(owner_id)
 where g.token=p_token;
 return invitation;
end $$;
revoke all on function public.no_invitation(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.no_invitation(uuid,integer,text) to service_role;
