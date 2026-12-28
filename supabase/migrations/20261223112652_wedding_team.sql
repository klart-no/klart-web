alter table public.no_weddings
 add column region text not null default '',
 add column estimate int check(estimate between 0 and 5000),
 add column program jsonb not null default '[]' check(jsonb_typeof(program)='array'),
 add column show_seats boolean not null default false,
 add column kitchen_token uuid unique,
 add column kitchen_until timestamptz,
 add column revision int not null default 0;
alter table public.no_guests
 add column circle text not null default '' check(length(circle)<=60),
 add column phone text not null default '' check(length(phone)<=30),
 add column email text not null default '' check(length(email)<=254),
 add column message text not null default '' check(length(message)<=500),
 add column members jsonb not null default '[]' check(jsonb_typeof(members)='array' and jsonb_array_length(members)<=12),
 add column sent_at timestamptz,
 add column reminded_at timestamptz,
 add column revision int not null default 0;
-- Historical note mixes messages and internal notes. Keep it host-only.
create function public.no_bump_revision() returns trigger language plpgsql set search_path='' as $$
begin
 if old.owner_id<>new.owner_id then raise exception 'Cannot transfer wedding'; end if;
 new.revision:=old.revision+1;
 return new;
end $$;
revoke all on function public.no_bump_revision() from public,anon,authenticated;
create trigger no_guest_revision before update on public.no_guests for each row execute function public.no_bump_revision();
create trigger no_wedding_revision before update on public.no_weddings for each row execute function public.no_bump_revision();

-- The owner grants a confirmed account access. Partners cannot delegate or delete a wedding.
create table public.no_partners(
 owner_id uuid primary key references public.no_weddings(owner_id) on delete cascade,
 partner_id uuid not null references auth.users(id) on delete cascade,
 email text not null, check(owner_id<>partner_id));
create index no_partners_account on public.no_partners(partner_id);
alter table public.no_partners enable row level security;
revoke all on public.no_partners from public,anon,authenticated;
grant select,delete on public.no_partners to authenticated;
create policy team_read on public.no_partners for select to authenticated using((select auth.uid()) in (owner_id,partner_id));
create policy team_leave on public.no_partners for delete to authenticated using((select auth.uid()) in (owner_id,partner_id));
create function public.no_add_partner(address text) returns void language plpgsql security definer set search_path='' as $$
declare partner uuid;
begin
 if not exists(select 1 from public.no_weddings where owner_id=auth.uid()) then raise exception 'Missing plan';end if;
 select id into partner from auth.users where lower(email)=lower(trim(address)) and email_confirmed_at is not null and deleted_at is null and is_sso_user is not true;
 if partner is null or partner=auth.uid() then raise exception 'No confirmed partner';end if;
 insert into public.no_partners values(auth.uid(),partner,lower(trim(address)));
end $$;
revoke all on function public.no_add_partner(text) from public,anon;
grant execute on function public.no_add_partner(text) to authenticated;
create policy partner_wedding_read on public.no_weddings for select to authenticated using(owner_id in (select owner_id from public.no_partners where partner_id=auth.uid()));
create policy partner_wedding_edit on public.no_weddings for update to authenticated using(owner_id in (select owner_id from public.no_partners where partner_id=auth.uid()));
create policy partner_guests on public.no_guests for all to authenticated using(owner_id in (select owner_id from public.no_partners where partner_id=auth.uid())) with check(owner_id in (select owner_id from public.no_partners where partner_id=auth.uid()));

-- Only the server can resolve a capability. No guest list, seating map or contact details are returned.
create function public.no_rsvp(code uuid,amount int default null,greeting_text text default '',persons jsonb default '[]',expected int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare g public.no_guests; w public.no_weddings; chairs jsonb;
begin
 if amount is not null then
 update public.no_guests a set attending=amount,message=greeting_text,members=persons,replied_at=now()
 from public.no_weddings b where a.owner_id=b.owner_id and a.token=code and a.revision=expected and amount between 0 and a.seats
 and jsonb_array_length(persons)=amount and (now() at time zone 'Europe/Oslo')::date<=coalesce(b.deadline,b.event_date);
 if not found then return null; end if;
 end if;
 select * into g from public.no_guests where token=code;
 if not found then return null;end if;
 select * into w from public.no_weddings where owner_id=g.owner_id;
 if w.show_seats and g.attending>0 then
 select jsonb_agg(jsonb_build_object('table',t->>'label','seat',s.num,'person',i))
 into chairs from jsonb_array_elements(w.seating->'items') t
 cross join lateral jsonb_array_elements_text(t->'places') with ordinality s(pid,num)
 cross join generate_series(0,g.attending-1) i where s.pid=g.id::text||'-'||i;
 end if;
 return jsonb_build_object('couple',w.couple,'event_date',w.event_date,'venue',w.venue,'invitation',w.invitation,'program',w.program,
 'greeting',w.greeting,'deadline',coalesce(w.deadline,w.event_date),'guest_name',g.guest_name,'seats',g.seats,
 'attending',g.attending,'note',g.message,'members',g.members,'revision',g.revision,'chairs',chairs,
 'closed',(now() at time zone 'Europe/Oslo')::date>coalesce(w.deadline,w.event_date));
end $$;
revoke all on function public.no_rsvp(uuid,int,text,jsonb,int) from public,anon,authenticated;
grant execute on function public.no_rsvp(uuid,int,text,jsonb,int) to service_role;
-- Retire old writes and prevent legacy notes being disclosed by older deployments.
create or replace function public.no_invitation(p_token uuid,p_count integer default null,p_note text default '') returns jsonb language sql security definer set search_path='' as $$
 select case when p_count is null then public.no_rsvp(p_token) else null end
$$;
create function public.no_kitchen(code uuid) returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('until',w.kitchen_until,'date',w.event_date,'total',coalesce(sum(g.attending),0),
 'rows',coalesce(jsonb_agg(jsonb_build_object('guest_name',g.guest_name,'id',g.id,'attending',g.attending,'members',g.members)) filter(where g.attending>0),'[]'::jsonb),
 'seating',w.seating) from public.no_weddings w left join public.no_guests g using(owner_id)
 where w.kitchen_token=code and w.kitchen_until>now() and w.kitchen_until<=now()+interval '7 days'
 group by w.owner_id
$$;
revoke all on function public.no_kitchen(uuid) from public,anon,authenticated;
grant execute on function public.no_kitchen(uuid) to service_role;

-- Only editorially checked prices and reviews may be used in comparisons.
create table public.no_price_checks(
 listing_id uuid primary key references public.listings(id) on delete cascade,
 checked_at timestamptz not null default now(),
 rating numeric check(rating between 1 and 5), rating_count int not null default 0 check(rating_count>=0));
alter table public.no_price_checks enable row level security;
revoke all on public.no_price_checks from public,anon,authenticated;
grant select on public.no_price_checks to authenticated;
create policy price_checks_read on public.no_price_checks for select to authenticated using(exists(select 1 from public.listings l where l.id=listing_id and l.status='published' and l.owner_user_id is not null and l.updated_at<=checked_at and checked_at>now()-interval '180 days'));
