-- Synthetic marketplace, booking and notification test. Run on an isolated migrated database.
begin;
do $test$
declare
 owner_id_test uuid:=gen_random_uuid(); vendor uuid; winner uuid; profile_id uuid; chosen uuid;
 req uuid; legacy uuid; offer jsonb; receipt uuid; result jsonb; d date:=current_date+60; service text;
begin
 foreach service in array array['dj','rental'] loop
 owner_id_test:=gen_random_uuid();
 insert into auth.users(id,email,email_confirmed_at) values(owner_id_test,owner_id_test||'@example.invalid',now());
 insert into public.no_weddings(owner_id,couple,event_date) values(owner_id_test,'Test & Test',d);
 perform set_config('request.jwt.claim.sub',owner_id_test::text,true);
 result:=public.no_market_manage('publish',jsonb_build_object('kind',service,'day',d,'area','Stavanger','guests',100,'hours',6,'priority','Pris','needs','Lyd og lys','expires',d-2,'consent','yes'));
 req:=(result->0->>'id')::uuid;
 for i in 1..2 loop
  vendor:=gen_random_uuid();profile_id:=gen_random_uuid();
  insert into auth.users(id,email,email_confirmed_at) values(vendor,vendor||'@example.invalid',now());
  insert into public.listings(id,owner_user_id,status,kind,name,region,slug,price_min,price_max,contact_email)
   values(profile_id,vendor,'published',service::public.listing_kind,'Test','Rogaland',profile_id::text,10,100,'demo@example.invalid');
  perform set_config('request.jwt.claim.sub',vendor::text,true);
  offer:=jsonb_build_object('request',req,'listing',profile_id,'fixed',10000,'per',20,'included','Lyd','excluded','Ingen',
   'valid_until',d-2,'consent','yes','bookable','yes','start','18:00','finish','00:00','terms','Privat test',
   'lines','[{"name":"Lys","state":"extra","price":500}]'::jsonb);
  set local role authenticated;
  if i=1 then perform public.no_market_offer(offer);else perform public.no_market_bid(offer);end if;
  reset role;
  if i=1 then
   winner:=vendor;
   select id into strict chosen from public.no_bids where request_id=req and supplier_id=winner;
  end if;
 end loop;
 -- An unrelated supplier cannot pause intake.
 begin
  perform public.no_market_manage('pause',jsonb_build_object('id',req));
  raise exception 'foreign pause';
 exception when no_data_found then null; end;
 perform set_config('request.jwt.claim.sub',owner_id_test::text,true);
 perform public.no_market_manage('pause',jsonb_build_object('id',req));
 vendor:=gen_random_uuid();profile_id:=gen_random_uuid();
 insert into auth.users(id,email,email_confirmed_at) values(vendor,vendor||'@example.invalid',now());
 insert into public.listings(id,owner_user_id,status,kind,name,region,slug,price_min,price_max,contact_email)
 values(profile_id,vendor,'published',service::public.listing_kind,'Test','Rogaland',profile_id::text,10,100,'demo@example.invalid');
 perform set_config('request.jwt.claim.sub',vendor::text,true);
 if exists(select from jsonb_array_elements(public.no_market_feed()->'requests') x where x->>'id'=req::text) then raise exception 'paused request visible';end if;
 begin
  perform public.no_market_offer(offer||jsonb_build_object('listing',profile_id));
  raise exception 'accepted late bid';
 exception when others then if sqlerrm<>'unavailable' then raise;end if; end;
 perform set_config('request.jwt.claim.sub',owner_id_test::text,true);
 perform public.no_market_manage('resume',jsonb_build_object('id',req));
 perform set_config('request.jwt.claim.sub',vendor::text,true);
 if not exists(select from jsonb_array_elements(public.no_market_feed()->'requests') x where x->>'id'=req::text) then raise exception 'resume failed';end if;
 perform set_config('request.jwt.claim.sub',owner_id_test::text,true);
 result:=public.no_market_manage('pause',jsonb_build_object('id',req));
 if not (result->0->>'paused')::boolean or (result->0->>'closed')::boolean then raise exception 'pause closed request';end if;
 select supplier_id into strict vendor from public.no_bids where request_id=req and supplier_id<>winner;
 perform set_config('request.jwt.claim.sub',vendor::text,true);
 select id into strict legacy from public.no_bids where request_id=req and supplier_id=vendor;
 if has_function_privilege('anon','public.no_market_accept(uuid,text[],integer,integer)','execute') or has_table_privilege('anon','public.no_offer_notices','select') then raise exception 'anon access';end if;
 set local role authenticated;
 begin perform public.no_market_accept(chosen,array['Lys'],12500,0);raise exception 'wrong owner';exception when no_data_found then null; end;
 perform set_config('request.jwt.claim.sub',owner_id_test::text,true);
 begin perform public.no_market_accept(legacy,'{}',12000,0);raise exception 'old bid accepted';exception when others then if sqlerrm<>'unavailable' then raise;end if;end;
 begin perform public.no_market_accept(chosen,array['Lys'],12000,0);raise exception 'incorrect price';exception when others then if sqlerrm<>'price' then raise;end if;end;
 reset role;
 insert into public.listing_busy_dates(listing_id,date,source) select listing_id,d,'manual' from public.no_bids where id=chosen;
 begin perform public.no_market_accept(chosen,array['Lys'],12500,0);raise exception 'double booking';exception when others then if sqlerrm<>'unavailable' then raise;end if;end;
 if exists(select from public.no_offer_notices where wedding=owner_id_test) then raise exception 'premature notification';end if;
 delete from public.listing_busy_dates where listing_id=(select listing_id from public.no_bids where id=chosen);
 set local role authenticated;
 receipt:=public.no_market_accept(chosen,array['Lys'],12500,0);
 begin perform public.no_market_accept(chosen,array['Lys'],12500,0);raise exception 'duplicate';exception when others then if sqlerrm<>'stale' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',winner::text,true);
 if (select count(bid) from public.no_offer_notices)<>1 or not exists(select bid from public.no_offer_notices where accepted and message like 'Test & Test%') then raise exception 'acceptance notice';end if;
 update public.no_offer_notices set seen=true where bid=chosen;
 if not exists(select bid from public.no_offer_notices where seen and bid=chosen) then raise exception 'mark seen';end if;
 perform set_config('request.jwt.claim.sub',vendor::text,true);
 if (select count(bid) from public.no_offer_notices)<>1 or exists(select bid from public.no_offer_notices where accepted or message like '%Test & Test%') then raise exception 'rejection privacy'; end if;
 reset role;
 if not exists(select from public.no_bookings b join public.listing_busy_dates l on l.listing_id=b.listing and l.date=d and l.source='booking'
   where b.id=receipt and b.stage='confirmed' and b.agreement->>'price'='12500')
  or not exists(select from public.no_requests where id=req and closed)
  or not exists(select from public.no_weddings where owner_id=owner_id_test and costs::text like '%12500%') then raise exception 'booking projection';end if;
 if service='rental' and not exists(select from public.no_weddings w, jsonb_array_elements(w.costs) c
    where w.owner_id=owner_id_test and c->>'kind'='rental' and c->>'name'='Utstyr') then raise exception 'rental budget';end if;
 end loop;
end $test$;
rollback;
