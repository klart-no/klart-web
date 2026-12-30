-- Keep the service change and access checks atomic. The new enum label is
-- usable after commit, so storage policies compare text during this migration.
alter type public.listing_kind add value 'rental';

alter table public.no_supplier_registration_drafts
 drop constraint no_supplier_registration_drafts_kind_check,
 add constraint no_supplier_registration_drafts_kind_check check (kind in ('dj','photographer','rental'));

-- Extend only the existing service allowlists, preserving the current guards,
-- security settings, function grants and the five-picture photographer minimum.
do $migration$
declare
  item record;
  original text;
  revised text;
begin
  for item in select * from (values
    ('no_supplier_guard()', '6bd391f0ee621049f7a7ab6d58db8c5d'),
    ('no_supplier_decide(uuid,uuid,timestamptz,text,text)', '8f354e42c047795f80c3fcabaab0adc6'),
    ('no_booking_begin(jsonb)', 'c89155ba43103c53fb965b911dac8bc4'),
    ('no_market_offer(jsonb)', '33e199ac13447f397aeff8c6f340bed5'),
    ('no_market_accept(uuid,text[],integer,integer)', 'da5d69dab0a52cb3d07f0a3387f43ea9'),
    ('no_booking_plan(public.no_bookings,boolean)', 'f4204d02104492e6a6adf91dca3a93ed')
  ) as expected(signature,body_hash)
  loop
    select pg_get_functiondef(oid) into strict original from pg_proc
      where oid=('public.'||item.signature)::regprocedure and md5(prosrc)=item.body_hash;
    revised:=replace(original,$old$('dj','photographer')$old$,$new$('dj','photographer','rental')$new$);
    revised:=replace(revised,$old$else 'fotograf-' end$old$,$new$when new.kind='rental' then 'utleie-' else 'fotograf-' end$new$);
    revised:=replace(revised,$old$else 'Fotograf' end$old$,$new$when category='rental' then 'Utstyr' else 'Fotograf' end$new$);
    revised:=replace(revised,$old$new.kind='dj' then 10$old$,$new$new.kind in ('dj','rental') then 10$new$);
    revised:=replace(revised,$old$new.kind='dj' then 3$old$,$new$new.kind in ('dj','rental') then 3$new$);
    if revised=original then raise exception 'Unexpected supplier function %',item.signature; end if;
    execute revised;
  end loop;
end $migration$;

alter policy "supplier adds draft media" on storage.objects with check (
 bucket_id='no-supplier-media'
 and split_part(name,'/',1)=(select auth.uid())::text
 and exists (
  select 1 from public.listings l
  where l.owner_user_id=(select auth.uid()) and l.status='draft'
  and l.kind::text in ('dj','photographer','rental') and l.id::text=split_part(storage.objects.name,'/',2)
 )
);
alter policy "supplier removes draft media" on storage.objects using (
 bucket_id='no-supplier-media'
 and split_part(name,'/',1)=(select auth.uid())::text
 and exists (
  select 1 from public.listings l
  where l.owner_user_id=(select auth.uid()) and l.status='draft'
  and l.kind::text in ('dj','photographer','rental') and l.id::text=split_part(storage.objects.name,'/',2)
 )
);
