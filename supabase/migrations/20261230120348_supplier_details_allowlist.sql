-- Only known keys with the expected shape and size may be stored in the `details` of a DJ or
-- photographer profile that an account writes itself. The form already sends only these keys
-- (pickDetails in src/lib/supplier.ts); this makes the database enforce it, so a direct API call
-- cannot add other keys or very large values. Service-role writes (seed data, support) are not
-- affected: no_supplier_guard returns early unless the caller is authenticated or anon.
--
-- Keep this list in step with detailKeys in src/lib/supplier.ts. A test compares the two.
create function public.no_supplier_details_valid(d jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare
 text_keys constant text[]:=array['travel','service','languages','education','awards','published',
   'yearsExperience','weddingsShot','deliveryTime','memberships','instagram','website','equipment',
   'secondShooter','filmLink','albumLink','videoLink','consent_at'];
 list_keys constant text[]:=array['genres','styles','included'];
 k text; v jsonb; e jsonb; pk text; pv jsonb;
begin
 if d is null or jsonb_typeof(d)<>'object' then return false; end if;
 for k,v in select key,value from jsonb_each(d) loop
   if k=any(text_keys) then
     if jsonb_typeof(v)<>'string' or length(v#>>'{}')>5000 then return false; end if;
   elsif k=any(list_keys) then
     if jsonb_typeof(v)<>'array' or jsonb_array_length(v)>50 then return false; end if;
     for e in select value from jsonb_array_elements(v) loop
       if jsonb_typeof(e)<>'string' or length(e#>>'{}')>200 then return false; end if;
     end loop;
   elsif k='packages' then
     if jsonb_typeof(v)<>'array' or jsonb_array_length(v)>5 then return false; end if;
     for e in select value from jsonb_array_elements(v) loop
       if jsonb_typeof(e)<>'object' then return false; end if;
       for pk,pv in select key,value from jsonb_each(e) loop
         if pk<>all(array['name','includes','price']) or jsonb_typeof(pv)<>'string'
            or length(pv#>>'{}')>1000 then return false; end if;
       end loop;
     end loop;
   elsif k='media' then
     -- Contents are checked when the profile is submitted (no_supplier_guard).
     if jsonb_typeof(v)<>'array' or jsonb_array_length(v)>157 then return false; end if;
   else
     return false;
   end if;
 end loop;
 return true;
end $$;
revoke all on function public.no_supplier_details_valid(jsonb) from public;
grant execute on function public.no_supplier_details_valid(jsonb) to anon, authenticated, service_role;

-- Same function as before (20261229192336) with one added check.
create or replace function public.no_supplier_guard() returns trigger language plpgsql set search_path='' as $$
declare
 prefix text; item jsonb; grp text; p text;
 n_profile int:=0; n_gallery int:=0; n_video int:=0;
begin
 if current_user not in ('authenticated','anon') then return new; end if;
 if tg_op='UPDATE' and (old.kind<>new.kind or old.id<>new.id or
    (old.kind<>'venue' and (old.status<>'draft' or old.slug<>new.slug))) then
   raise exception 'locked profile';
 end if;
 if new.kind in ('dj','photographer') and
   (new.status not in ('draft','pending') or new.reviews is distinct from '[]'::jsonb
   or new.slug is distinct from (case when new.kind='dj' then 'dj-' else 'fotograf-' end)||new.id::text
   or new.details ?| array['password','email','calendarUrl']) then
   raise exception 'invalid profile';
 end if;
 if new.kind in ('dj','photographer') and not public.no_supplier_details_valid(new.details) then
   raise exception 'invalid profile: details';
 end if;
 if new.kind in ('dj','photographer') and new.status='pending' then
   if nullif(btrim(new.details->>'consent_at'),'') is null then
     raise exception 'incomplete submission: consent';
   end if;
   if jsonb_typeof(coalesce(new.details->'media','[]'::jsonb))<>'array' then
     raise exception 'incomplete submission: media';
   end if;
   prefix:=new.owner_user_id::text||'/'||new.id::text||'/';
   for item in select value from jsonb_array_elements(coalesce(new.details->'media','[]'::jsonb)) loop
     grp:=case when jsonb_typeof(item)='object' then item->>'group' end;
     p:=case when jsonb_typeof(item)='object' then item->>'path' end;
     if grp is null or p is null or grp not in ('profile','gallery','video')
        or left(p,length(prefix))<>prefix
        or substr(p,length(prefix)+1) !~ (case when grp='video'
             then '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(mp4|mov|webm)$'
             else '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(jpg|webp|png|avif)$' end)
        or not exists(select from storage.objects o where o.bucket_id='no-supplier-media' and o.name=p) then
       raise exception 'incomplete submission: media';
     end if;
     if grp='profile' then n_profile:=n_profile+1;
     elsif grp='gallery' then n_gallery:=n_gallery+1;
     else n_video:=n_video+1; end if;
   end loop;
   if (select count(distinct value->>'path')<>count(*)
       from jsonb_array_elements(coalesce(new.details->'media','[]'::jsonb))) then
     raise exception 'incomplete submission: media';
   end if;
   if n_profile>1
      or n_gallery>(case when new.kind='dj' then 10 else 150 end)
      or n_video>(case when new.kind='dj' then 3 else 6 end)
      or (new.kind='photographer' and n_gallery<20) then
     raise exception 'incomplete submission: media count';
   end if;
 end if;
 return new;
end $$;
