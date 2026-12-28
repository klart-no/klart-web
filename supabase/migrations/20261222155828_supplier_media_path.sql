alter policy "supplier adds draft media" on storage.objects with check (
 bucket_id='no-supplier-media'
 and split_part(name,'/',1)=(select auth.uid())::text
 and exists (
  select 1 from public.listings l
  where l.owner_user_id=(select auth.uid()) and l.status='draft'
  and l.kind in ('dj','photographer') and l.id::text=split_part(storage.objects.name,'/',2)
 )
);
alter policy "supplier removes draft media" on storage.objects using (
 bucket_id='no-supplier-media'
 and split_part(name,'/',1)=(select auth.uid())::text
 and exists (
  select 1 from public.listings l
  where l.owner_user_id=(select auth.uid()) and l.status='draft'
  and l.kind in ('dj','photographer') and l.id::text=split_part(storage.objects.name,'/',2)
 )
);
