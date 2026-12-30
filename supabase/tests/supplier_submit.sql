-- Run as one transaction. Everything is rolled back. All identities are synthetic.
-- Checks the submit rules in no_supplier_guard (migration supplier_submit_checks).
begin;
insert into storage.buckets(id,name,public) values('no-supplier-media','no-supplier-media',false)
 on conflict (id) do nothing;
do $test$
declare
 u uuid:=gen_random_uuid(); other uuid:=gen_random_uuid();
 ph uuid:=gen_random_uuid(); dj uuid:=gen_random_uuid();
 media jsonb; dj_media jsonb; extra text; foreign_path text; ok boolean;
begin
 insert into auth.users(id,email,email_confirmed_at)
  values(u,u||'@example.invalid',now()),(other,other||'@example.invalid',now());
 insert into public.listings(id,kind,owner_user_id,slug,status,name,region,price_min,price_max,contact_email,details)
  values(ph,'photographer',u,'fotograf-'||ph,'draft','Test','Oslo',1000,2000,u||'@example.invalid','{}'),
        (dj,'dj',u,'dj-'||dj,'draft','Test','Oslo',1000,2000,u||'@example.invalid','{}');

 -- Photographer files: one profile image and 20 gallery images.
 insert into storage.objects(bucket_id,name)
  select 'no-supplier-media',u||'/'||ph||'/'||gen_random_uuid()||'.jpg' from generate_series(1,21);
 select jsonb_agg(jsonb_build_object('group',case when n=1 then 'profile' else 'gallery' end,'path',name) order by n)
  into media
  from (select name,row_number() over (order by name) n from storage.objects where name like u::text||'/'||ph::text||'/%') s;
 -- An extra image that exists, for tests that vary one thing at a time.
 extra:=u||'/'||ph||'/'||gen_random_uuid()||'.jpg';
 foreign_path:=other||'/'||ph||'/'||gen_random_uuid()||'.jpg';
 insert into storage.objects(bucket_id,name) values('no-supplier-media',extra),('no-supplier-media',foreign_path);

 -- DJ files: 11 gallery images and 4 videos.
 insert into storage.objects(bucket_id,name)
  select 'no-supplier-media',u||'/'||dj||'/'||gen_random_uuid()||'.jpg' from generate_series(1,11);
 insert into storage.objects(bucket_id,name)
  select 'no-supplier-media',u||'/'||dj||'/'||gen_random_uuid()||'.mp4' from generate_series(1,4);

 perform set_config('request.jwt.claim.sub',u::text,true);
 set local role authenticated;

 -- Photographer, every case must be rejected and leave the draft untouched.
 ok:=false; begin
  update public.listings set details=jsonb_build_object('media',media),status='pending' where id=ph;
 exception when others then ok:=sqlerrm like 'incomplete submission%'; end;
 if not ok then raise exception 'missing consent accepted'; end if;

 ok:=false; begin
  update public.listings set details=jsonb_build_object('consent_at',now(),'media',(select jsonb_agg(x) from jsonb_array_elements(media) with ordinality t(x,i) where i<=5)),status='pending' where id=ph;
 exception when others then ok:=sqlerrm like 'incomplete submission%'; end;
 if not ok then raise exception '4 gallery images accepted'; end if;

 ok:=false; begin
  update public.listings set details=jsonb_build_object('consent_at',now(),'media','[]'::jsonb),status='pending' where id=ph;
 exception when others then ok:=sqlerrm like 'incomplete submission%'; end;
 if not ok then raise exception 'photographer without images accepted'; end if;

 ok:=false; begin
  update public.listings set details=jsonb_build_object('consent_at',now(),
   'media',media||jsonb_build_array(jsonb_build_object('group','gallery','path',u||'/'||ph||'/'||gen_random_uuid()||'.jpg'))),
   status='pending' where id=ph;
 exception when others then ok:=sqlerrm like 'incomplete submission%'; end;
 if not ok then raise exception 'file that is not in storage accepted'; end if;

 ok:=false; begin
  update public.listings set details=jsonb_build_object('consent_at',now(),
   'media',media||jsonb_build_array(jsonb_build_object('group','gallery','path',foreign_path))),
   status='pending' where id=ph;
 exception when others then ok:=sqlerrm like 'incomplete submission%'; end;
 if not ok then raise exception 'file under another account accepted'; end if;

 ok:=false; begin
  update public.listings set details=jsonb_build_object('consent_at',now(),'media',media||jsonb_build_array(media->1)),status='pending' where id=ph;
 exception when others then ok:=sqlerrm like 'incomplete submission%'; end;
 if not ok then raise exception 'duplicate file accepted'; end if;

 ok:=false; begin
  update public.listings set details=jsonb_build_object('consent_at',now(),
   'media',media||jsonb_build_array(jsonb_build_object('group','video','path',extra))),status='pending' where id=ph;
 exception when others then ok:=sqlerrm like 'incomplete submission%'; end;
 if not ok then raise exception 'image stored as video accepted'; end if;

 ok:=false; begin
  update public.listings set details=jsonb_build_object('consent_at',now(),
   'media',media||jsonb_build_array(jsonb_build_object('group','document','path',extra))),status='pending' where id=ph;
 exception when others then ok:=sqlerrm like 'incomplete submission%'; end;
 if not ok then raise exception 'unknown group accepted'; end if;

 ok:=false; begin
  update public.listings set details=jsonb_build_object('consent_at',now(),
   'media',media||jsonb_build_array(jsonb_build_object('group','profile','path',extra))),status='pending' where id=ph;
 exception when others then ok:=sqlerrm like 'incomplete submission%'; end;
 if not ok then raise exception 'two profile images accepted'; end if;

 if (select status from public.listings where id=ph)<>'draft' then raise exception 'draft changed by a rejected submit'; end if;

 -- Drafts can still be saved with incomplete data.
 update public.listings set details=jsonb_build_object('travel','Oslo') where id=ph;

 -- A complete photographer profile is accepted, with exactly the minimum of
 -- 5 gallery images (one profile image and five gallery images).
 update public.listings set details=jsonb_build_object('consent_at',now(),'media',(select jsonb_agg(x) from jsonb_array_elements(media) with ordinality t(x,i) where i<=6)),status='pending' where id=ph;
 if (select status from public.listings where id=ph)<>'pending' then raise exception 'complete profile not submitted'; end if;

 -- DJ: media limits are lower and nothing is required.
 select jsonb_agg(jsonb_build_object('group','gallery','path',name)) into dj_media
  from storage.objects where name like u::text||'/'||dj::text||'/%.jpg';
 ok:=false; begin
  update public.listings set details=jsonb_build_object('consent_at',now(),'media',dj_media),status='pending' where id=dj;
 exception when others then ok:=sqlerrm like 'incomplete submission%'; end;
 if not ok then raise exception '11 dj gallery images accepted'; end if;

 select jsonb_agg(jsonb_build_object('group','video','path',name)) into dj_media
  from storage.objects where name like u::text||'/'||dj::text||'/%.mp4';
 ok:=false; begin
  update public.listings set details=jsonb_build_object('consent_at',now(),'media',dj_media),status='pending' where id=dj;
 exception when others then ok:=sqlerrm like 'incomplete submission%'; end;
 if not ok then raise exception '4 dj videos accepted'; end if;

 update public.listings set details=jsonb_build_object('consent_at',now(),'media','[]'::jsonb),status='pending' where id=dj;
 if (select status from public.listings where id=dj)<>'pending' then raise exception 'dj without media not submitted'; end if;

 -- Once pending the owner can no longer change it.
 ok:=false; begin
  update public.listings set details='{}' where id=dj;
 exception when others then ok:=sqlerrm='locked profile'; end;
 if not ok then raise exception 'pending profile editable'; end if;
 reset role;
end $test$;
rollback;
