-- The server provisions this private bucket with the Storage API.
-- Suppliers may stage uploads only for a draft they own.
create policy "supplier adds draft media" on storage.objects
for insert to authenticated with check (
 bucket_id='no-supplier-media'
 and split_part(name,'/',1)=(select auth.uid())::text
 and exists (
  select 1 from public.listings l
  where l.owner_user_id=(select auth.uid()) and l.status='draft'
  and l.kind in ('dj','photographer') and l.id::text=split_part(name,'/',2)
 )
);
create policy "supplier reads own media" on storage.objects
for select to authenticated using (
 bucket_id='no-supplier-media'
 and split_part(name,'/',1)=(select auth.uid())::text
);
create policy "supplier removes draft media" on storage.objects
for delete to authenticated using (
 bucket_id='no-supplier-media'
 and split_part(name,'/',1)=(select auth.uid())::text
 and exists (
  select 1 from public.listings l
  where l.owner_user_id=(select auth.uid()) and l.status='draft'
  and l.kind in ('dj','photographer') and l.id::text=split_part(name,'/',2)
 )
);
-- Registration only needs ordinary row operations.
revoke truncate, references, trigger on public.listings, public.listing_busy_dates from anon, authenticated;
