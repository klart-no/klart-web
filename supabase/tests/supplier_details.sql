-- Run as one transaction. Everything is rolled back. All identities are synthetic.
-- Checks which `details` an account may store on a DJ or photographer profile
-- (no_supplier_details_valid, called from no_supplier_guard).
begin;
do $test$
declare
 u uuid:=gen_random_uuid(); ph uuid:=gen_random_uuid(); fresh uuid:=gen_random_uuid();
 ok boolean; cases jsonb; c jsonb; label text;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,u||'@example.invalid',now());
 insert into public.listings(id,kind,owner_user_id,slug,status,name,region,price_min,price_max,contact_email,details)
  values(ph,'photographer',u,'fotograf-'||ph,'draft','Test','Oslo',1000,2000,u||'@example.invalid','{}');

 -- The pure function first.
 if not public.no_supplier_details_valid('{}') then raise exception 'empty details rejected'; end if;
 if not public.no_supplier_details_valid('{"travel":"Oslo","genres":["pop"],"included":["lys"],
    "packages":[{"name":"Vielse","includes":"3 timer","price":"9000"}],"media":[],"consent_at":"2026-01-01T00:00:00Z"}') then
   raise exception 'normal details rejected';
 end if;

 -- Each of these must be refused for an account that writes its own profile.
 cases:=jsonb_build_array(
  jsonb_build_object('label','unknown key','details',jsonb_build_object('is_admin','true')),
  jsonb_build_object('label','legacy object key','details',jsonb_build_object('cv',jsonb_build_object('a','b'))),
  jsonb_build_object('label','text as number','details',jsonb_build_object('travel',5)),
  jsonb_build_object('label','text as object','details',jsonb_build_object('website',jsonb_build_object('x','y'))),
  jsonb_build_object('label','text too long','details',jsonb_build_object('equipment',repeat('x',5001))),
  jsonb_build_object('label','list as string','details',jsonb_build_object('genres','pop')),
  jsonb_build_object('label','51 list items','details',jsonb_build_object('styles',(select jsonb_agg('s'||i) from generate_series(1,51) i))),
  jsonb_build_object('label','list item not text','details',jsonb_build_object('included',jsonb_build_array(1))),
  jsonb_build_object('label','list item too long','details',jsonb_build_object('genres',jsonb_build_array(repeat('x',201)))),
  jsonb_build_object('label','six packages','details',jsonb_build_object('packages',(select jsonb_agg(jsonb_build_object('name','p','price','1')) from generate_series(1,6)))),
  jsonb_build_object('label','package extra key','details',jsonb_build_object('packages',jsonb_build_array(jsonb_build_object('name','p','role','admin')))),
  jsonb_build_object('label','package value not text','details',jsonb_build_object('packages',jsonb_build_array(jsonb_build_object('price',9000)))),
  jsonb_build_object('label','media not a list','details',jsonb_build_object('media','x')),
  jsonb_build_object('label','158 media entries','details',jsonb_build_object('media',(select jsonb_agg(jsonb_build_object('group','gallery','path','p'||i)) from generate_series(1,158) i))),
  jsonb_build_object('label','details is a list','details','[]'::jsonb),
  jsonb_build_object('label','details is null','details','null'::jsonb)
 );

 perform set_config('request.jwt.claim.sub',u::text,true);
 set local role authenticated;
 for c in select value from jsonb_array_elements(cases) loop
   label:=c->>'label'; ok:=false;
   begin
     update public.listings set details=c->'details' where id=ph;
   exception when others then ok:=sqlerrm='invalid profile: details';
   end;
   if not ok then raise exception 'accepted: %',label; end if;
 end loop;

 -- Creating a new profile with an unknown key is refused as well.
 ok:=false;
 begin
  insert into public.listings(id,kind,owner_user_id,slug,status,name,region,price_min,price_max,contact_email,details)
   values(fresh,'dj',u,'dj-'||fresh,'draft','Test','Oslo',1,2,u||'@example.invalid','{"is_admin":"true"}');
 exception when others then ok:=sqlerrm='invalid profile: details'; end;
 if not ok then raise exception 'insert with unknown key accepted'; end if;

 -- What the wizard really sends is accepted, and the draft is unchanged by the refusals above.
 update public.listings set details=jsonb_build_object(
   'travel','Hele Norge','service','begge','languages','Norsk, engelsk','instagram','@fotograf',
   'styles',jsonb_build_array('Reportasje','Klassisk'),'included',jsonb_build_array('Lys'),
   'packages',jsonb_build_array(jsonb_build_object('name','Vielse','includes','3 timer','price','9000')),
   'media',jsonb_build_array(),'consent_at',now()) where id=ph;
 if (select details->>'travel' from public.listings where id=ph)<>'Hele Norge' then raise exception 'valid details not saved'; end if;
 reset role;

 -- Support and seed data written with the service role are not limited by this check.
 update public.listings set details=jsonb_build_object('cv',jsonb_build_object('a','b'),'maxHours',5) where id=ph;
 if (select details->'cv'->>'a' from public.listings where id=ph)<>'b' then raise exception 'service role blocked'; end if;
end $test$;
rollback;
