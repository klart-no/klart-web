-- The album API reads these two fields in addition to its existing projection.
grant select (album_until,album_closed) on public.no_weddings to service_role;
-- Deletions require fresh authentication via the server, even for owners.
revoke delete on public.no_weddings from authenticated, anon, public;

-- Server only. The API supplies the verified account ID, never a selected plan ID.
create function public.no_privacy_export(actor uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
   'wedding',(select to_jsonb(w)-'kitchen_token'-'album_token' from public.no_weddings w where w.owner_id=actor),
   'guests',array(select to_jsonb(g)-'token' from public.no_guests g where g.owner_id=actor order by g.created_at),
   'partner', (select p.email from public.no_partners p where p.owner_id=actor),
   'dispatch',array(select to_jsonb(d)-'provider_ref' from public.no_dispatch d where d.owner_id=actor),
   'requests',array(select to_jsonb(r) from public.no_requests r where r.owner_id=actor),
   'offers',array(select to_jsonb(b)-'supplier_id' from public.no_bids b join public.no_requests r on b.request_id=r.id where r.owner_id=actor),
   'photos',array(select o.name from storage.objects o where o.bucket_id='no-wedding-photos' and split_part(o.name,'/',1)=actor::text)
 )
$$;

-- Check dependencies immediately before Auth deletion. No linked plan is deleted here.
create function public.no_account_clear(actor uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select actor is not null
   and not exists(select from public.no_weddings where owner_id=actor)
   and not exists(select from public.no_supplier_admins where user_id=actor)
   and not exists(select from public.listings where owner_user_id=actor)
   and not exists(select from public.no_bids where supplier_id=actor)
   and not exists(select from public.no_supplier_events where no_supplier_events.actor=$1)
   and not exists(select from storage.objects o where o.owner_id=actor::text or
     (o.bucket_id in ('no-wedding-photos','no-supplier-media') and split_part(o.name,'/',1)=actor::text))
$$;

-- Lock the expected version before removing photo objects via the Storage API.
-- Changing the album key prevents new requests with previously shared links.
create function public.no_privacy_remove(actor uuid, expected integer, prepare boolean)
returns integer language plpgsql security definer set search_path='' as $$
declare current_revision integer;
begin
 select revision into current_revision from public.no_weddings
 where owner_id=actor and revision=expected for update;
 if not found then return null; end if;
 if prepare then
   update public.no_weddings set album_token=gen_random_uuid(), album_closed=true
     where owner_id=actor returning revision into current_revision;
   return current_revision;
 end if;
 if exists(select from storage.objects o where o.bucket_id='no-wedding-photos'
    and split_part(o.name,'/',1)=actor::text) then return null; end if;
 delete from public.no_weddings where owner_id=actor and revision=expected;
 if not found then return null; end if;
 return current_revision;
end $$;

revoke all on function public.no_privacy_export(uuid), public.no_account_clear(uuid),
 public.no_privacy_remove(uuid,integer,boolean) from public,anon,authenticated;
grant execute on function public.no_privacy_export(uuid), public.no_account_clear(uuid),
 public.no_privacy_remove(uuid,integer,boolean) to service_role;
