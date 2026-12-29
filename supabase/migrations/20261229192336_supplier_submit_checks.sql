-- A DJ or photographer profile may only be sent for review when it is complete.
-- These rules used to exist only in the browser (src/lib/supplier.ts media()), so a
-- direct API call could submit an empty profile. The checks run in the same
-- transaction as the status change. Service-role updates (review, support) are not
-- affected: the function still returns early unless the caller is authenticated or anon.
--
-- Rules for status 'pending':
--   * details.consent_at is set
--   * details.media is a list of {group, path} where every file exists in the
--     no-supplier-media bucket, lies under <owner>/<listing>/, has a UUID file name
--     with an extension that fits its group, and is listed once
--   * at most 1 profile image; at most 10 (dj) or 150 (photographer) gallery images;
--     at most 3 (dj) or 6 (photographer) videos
--   * photographers have at least 20 gallery images
-- The limits mirror media() in src/lib/supplier.ts. Change both together.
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
