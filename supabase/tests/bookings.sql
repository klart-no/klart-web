-- Disposable project only. Exercise two couples trying to reserve one supplier.
begin;
do $test$
declare
 a uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); other uuid:=gen_random_uuid();
 l uuid:=gen_random_uuid(); d date:=current_date+60; first_id uuid; second_id uuid;
 offer jsonb:=jsonb_build_object('price',24000,'start','18:00','finish','02:00','included','Lyd',
  'excluded','Reise','expires',d-1,'terms','Betaling direkte');
 enquiry jsonb:=jsonb_build_object('listing',l,'day',d,'brief','Stavanger 100 gjester');
 account uuid; t uuid;
begin
 insert into auth.users(id,email,email_confirmed_at) select u,u||'@example.invalid',now() from unnest(array[a,s,other]) u;
 insert into public.listings(id,owner_user_id,status,kind,name,region,slug,price_min,price_max,contact_email)
 values(l,s,'published','dj','Fixture','Rogaland',l::text,100,200,'test@example.invalid');
 if has_function_privilege('anon','public.no_booking_begin(jsonb)','execute')
 or has_table_privilege('authenticated','public.no_bookings','select') then raise exception 'direct access';end if;

 foreach account in array array[a,other] loop
  insert into public.no_weddings(owner_id,couple,event_date) values(account,'Synthetic',d);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',account::text,true);
  t:=public.no_booking_begin(enquiry);
  if account=a then first_id:=t;else second_id:=t;end if;
  begin perform public.no_booking_act(t,0,'quote',offer);raise exception 'customer quoted';
  exception when others then if sqlerrm<>'transition' then raise;end if;end;
  perform set_config('request.jwt.claim.sub',s::text,true);
  if not (public.no_booking_inbox(true)->'rows' @> jsonb_build_array(jsonb_build_object('id',t))) then raise exception 'missing notification';end if;
  perform public.no_booking_act(t,0,'read');
  perform public.no_booking_act(t,0,'quote',offer);
  begin perform public.no_booking_act(t,0,'message','{"body":"Hello"}');raise exception 'stale update';
  exception when others then if sqlerrm<>'stale' then raise;end if;end;
  perform set_config('request.jwt.claim.sub',account::text,true);
  perform public.no_booking_act(t,1,'request');
  perform set_config('request.jwt.claim.sub',s::text,true);
  perform public.no_booking_act(t,2,'ready');
  reset role;
 end loop;

 perform set_config('request.jwt.claim.sub',a::text,true);
 begin perform public.no_booking_act(second_id,3,'confirm');raise exception 'cross account';
 exception when others then if sqlerrm<>'denied' then raise;end if;end;
 perform public.no_booking_act(first_id,3,'confirm');
 if (select costs#>>'{0,quotes,0,arrival}' from public.no_weddings where owner_id=a) is distinct from '18:00'
 then raise exception 'schedule';end if;
 perform set_config('request.jwt.claim.sub',other::text,true);
 begin perform public.no_booking_act(second_id,3,'confirm');raise exception 'double booking';
 exception when others then if sqlerrm<>'unavailable' then raise;end if;end;

 perform set_config('request.jwt.claim.sub',s::text,true);
 perform public.no_booking_act(first_id,4,'revise',offer||'{"price":25000}');
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.no_booking_act(first_id,5,'confirm');
 if (select costs#>>'{0,quotes,0,fixed}' from public.no_weddings where owner_id=a) is distinct from '25000'
 then raise exception 'price change';end if;
 perform public.no_booking_act(first_id,6,'cancel','{"body":"New date"}');
 begin perform public.no_booking_act(first_id,7,'release');raise exception 'unilateral release';
 exception when others then if sqlerrm<>'transition' then raise;end if;end;
 insert into public.listing_busy_dates values(l,d,'manual');
 perform set_config('request.jwt.claim.sub',s::text,true);
 perform public.no_booking_act(first_id,7,'release');
 if (select costs from public.no_weddings where owner_id=a)<>'[]' or
 not exists(select from public.listing_busy_dates where listing_id=l and source='manual')
 or exists(select from public.listing_busy_dates where listing_id=l and source='booking') then raise exception 'cancel';end if;
end $test$;
rollback;

-- Marketplace handoff and history use the same inbox as a direct request.
begin;
do $market$
declare
 a uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
 d date:=current_date+60; request uuid; bid uuid; t uuid; feed jsonb;
begin
 insert into auth.users(id,email,email_confirmed_at) select u,u||'@example.invalid',now() from unnest(array[a,s]) u;
 insert into public.no_weddings(owner_id,couple,event_date) values(a,'Synthetic',d);
 insert into public.listings(id,owner_user_id,status,kind,name,region,slug,price_min,price_max,contact_email)
 values(l,s,'published','photographer','Fixture','Rogaland',l::text,100,200,'test@example.invalid');
 insert into public.no_requests(owner_id,kind,day,area,guests,hours,priority,needs,expires)
 values(a,'photographer',d,'Oslo',90,8,'Pris','Bilder',d-1) returning id into request;
 insert into public.no_bids(request_id,supplier_id,listing_id,name,email,fixed,per,included,excluded,valid_until)
 values(request,s,l,'Fixture','test@example.invalid',1000,0,'Foto','Reise',d) returning id into bid;
 perform set_config('request.jwt.claim.sub',a::text,true);
 t:=public.no_booking_begin(jsonb_build_object('bid',bid,'day',d,'brief','Foto og film'));
 perform set_config('request.jwt.claim.sub',s::text,true);
 perform public.no_booking_preference(true);
 perform public.no_booking_act(t,0,'message','{"body":"Velkommen"}');
 if public.no_booking_inbox(true)->>'email' is distinct from 'true' then raise exception 'preference';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 feed:=public.no_booking_inbox(false);
 if feed#>>'{rows,0,events,1,body}' is distinct from 'Velkommen' or feed#>>'{rows,0,events,1,unread}' is distinct from 'true'
  or (feed#>'{rows,0}') ?| array['customer','supplier'] then raise exception 'history';end if;
 perform public.no_booking_act(t,1,'read');
 if public.no_booking_inbox(false)#>>'{rows,0,events,1,unread}' is distinct from 'false' then raise exception 'read';end if;
 begin perform public.no_booking_act(t,1,'review','{"stars":5,"body":"OK"}');raise exception 'early review';
 exception when others then if sqlerrm<>'transition' then raise;end if; end;
 update public.no_bookings set day=current_date-1,stage='confirmed' where id=t;
 perform public.no_booking_act(t,1,'review','{"stars":5,"body":"OK"}');
 begin perform public.no_booking_act(t,2,'review','{"stars":5,"body":"OK"}');raise exception 'duplicate review';
 exception when unique_violation then null;end;
end $market$;
rollback;
