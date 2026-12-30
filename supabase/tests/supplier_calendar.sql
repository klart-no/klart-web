-- Run as one transaction. Everything is rolled back. All identities are synthetic.
-- Checks the calendar link table and the functions that import busy days
-- (migration ical_feeds).
begin;
do $test$
declare
 u uuid:=gen_random_uuid(); other uuid:=gen_random_uuid();
 l uuid:=gen_random_uuid(); m uuid:=gen_random_uuid();
 d0 date:=current_date+10;
 sealed text:='v1.k1.AAAAAAAAAAAAAAAA.'||repeat('B',40);
 ok boolean; n integer; r record; days date[];
begin
 insert into auth.users(id,email,email_confirmed_at)
  values(u,u||'@example.invalid',now()),(other,other||'@example.invalid',now());
 insert into public.listings(id,kind,owner_user_id,slug,status,name,region,price_min,price_max,contact_email,details)
  values(l,'dj',u,'dj-'||l,'published','Test','Oslo',1000,2000,u||'@example.invalid','{}'),
        (m,'photographer',other,'fotograf-'||m,'published','Test','Oslo',1000,2000,other||'@example.invalid','{}');
 -- Days that must survive every import: one typed in by hand, one booked.
 insert into public.listing_busy_dates(listing_id,date,source)
  values(l,d0,'manual'),(l,d0+1,'booking'),(l,d0+2,'ical');
 -- A second supplier with its own link and imported day.
 insert into public.no_calendar_feeds(listing_id,url_sealed,host) values(m,sealed,'other.example.com');
 insert into public.listing_busy_dates(listing_id,date,source) values(m,d0,'ical');

 -- The owner connects a link.
 perform set_config('request.jwt.claim.sub',u::text,true);
 set local role authenticated;
 select count(*) into n from public.no_calendar_feed_status(l);
 if n<>0 then raise exception 'status before connecting'; end if;
 perform public.no_calendar_feed_save(l,sealed,'calendar.example.com');
 select * into r from public.no_calendar_feed_status(l);
 if r.host<>'calendar.example.com' or r.status<>'pending' or r.last_error is not null or r.day_count<>0
  or r.last_synced_at is not null then raise exception 'status after save'; end if;

 -- The sealed link is not readable from the browser, in any way.
 ok:=false; begin perform 1 from public.no_calendar_feeds;
 exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'table readable by owner'; end if;
 ok:=false; begin insert into public.no_calendar_feeds(listing_id,url_sealed,host) values(m,sealed,'x');
 exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'table writable by owner'; end if;
 ok:=false; begin perform public.no_calendar_feed_apply(l,d0,d0+30,array[d0]);
 exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'owner can import days'; end if;
 ok:=false; begin perform public.no_calendar_feed_failed(l,'timeout');
 exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'owner can record a result'; end if;

 -- Bad input is refused.
 ok:=false; begin perform public.no_calendar_feed_save(l,'short','calendar.example.com');
 exception when others then ok:=sqlerrm='invalid feed'; end;
 if not ok then raise exception 'short link accepted'; end if;
 ok:=false; begin perform public.no_calendar_feed_save(l,sealed,'');
 exception when others then ok:=sqlerrm='invalid feed'; end;
 if not ok then raise exception 'empty host accepted'; end if;
 ok:=false; begin perform public.no_calendar_feed_save(l,repeat('x',4097),'calendar.example.com');
 exception when others then ok:=sqlerrm='invalid feed'; end;
 if not ok then raise exception 'oversized link accepted'; end if;

 -- Someone else cannot see, replace or remove it.
 perform set_config('request.jwt.claim.sub',other::text,true);
 ok:=false; begin perform * from public.no_calendar_feed_status(l);
 exception when others then ok:=sqlerrm='not found'; end;
 if not ok then raise exception 'status visible to another user'; end if;
 ok:=false; begin perform public.no_calendar_feed_save(l,sealed,'evil.example.com');
 exception when others then ok:=sqlerrm='not found'; end;
 if not ok then raise exception 'another user replaced the link'; end if;
 ok:=false; begin perform public.no_calendar_feed_remove(l);
 exception when others then ok:=sqlerrm='not found'; end;
 if not ok then raise exception 'another user removed the link'; end if;
 -- A visitor who is not logged in cannot call any of it.
 set local role anon;
 ok:=false; begin perform * from public.no_calendar_feed_status(l);
 exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'anon can read status'; end if;
 reset role;

 -- The server imports days: only 'ical' rows are replaced.
 set local role service_role;
 n:=public.no_calendar_feed_apply(l,d0,d0+400,array[d0,d0+1,d0+5,d0+5]);
 if n<>3 then raise exception 'imported % days, expected 3 distinct',n; end if;
 select array_agg(date order by date) into days from public.listing_busy_dates where listing_id=l and source='ical';
 if days<>array[d0,d0+1,d0+5] then raise exception 'imported days wrong: %',days; end if;
 if not exists(select 1 from public.listing_busy_dates where listing_id=l and date=d0 and source='manual')
  then raise exception 'manual day lost'; end if;
 if not exists(select 1 from public.listing_busy_dates where listing_id=l and date=d0+1 and source='booking')
  then raise exception 'booked day lost'; end if;
 if exists(select 1 from public.listing_busy_dates where listing_id=l and date=d0+2 and source='ical')
  then raise exception 'stale imported day kept'; end if;
 -- Another supplier's days are never touched.
 perform public.no_calendar_feed_apply(l,d0,d0+400,array[d0+7]);
 if not exists(select 1 from public.listing_busy_dates where listing_id=m and date=d0 and source='ical')
  then raise exception 'another listing touched'; end if;
 n:=public.no_calendar_feed_apply(l,d0,d0+400,array[d0,d0+1,d0+5]);

 -- Bad windows and days are refused, and change nothing.
 ok:=false; begin perform public.no_calendar_feed_apply(l,d0,d0+30,array[d0+31]);
 exception when others then ok:=sqlerrm='invalid days'; end;
 if not ok then raise exception 'day outside window accepted'; end if;
 ok:=false; begin perform public.no_calendar_feed_apply(l,d0+5,d0,array[d0]);
 exception when others then ok:=sqlerrm='invalid window'; end;
 if not ok then raise exception 'backwards window accepted'; end if;
 ok:=false; begin perform public.no_calendar_feed_apply(l,d0,d0+801,array[d0]);
 exception when others then ok:=sqlerrm='invalid window'; end;
 if not ok then raise exception 'huge window accepted'; end if;
 ok:=false; begin perform public.no_calendar_feed_apply(l,d0,d0+30,null);
 exception when others then ok:=sqlerrm='invalid window'; end;
 if not ok then raise exception 'null days accepted'; end if;
 ok:=false; begin perform public.no_calendar_feed_apply(gen_random_uuid(),d0,d0+30,array[d0]);
 exception when others then ok:=sqlerrm='no feed'; end;
 if not ok then raise exception 'import without a link accepted'; end if;
 select count(*) into n from public.listing_busy_dates where listing_id=l and source='ical';
 if n<>3 then raise exception 'a refused import changed the days'; end if;

 -- A failed fetch keeps the last good days and records only a short code.
 perform public.no_calendar_feed_failed(l,'timeout');
 select count(*) into n from public.listing_busy_dates where listing_id=l and source='ical';
 if n<>3 then raise exception 'failure removed days'; end if;
 ok:=false; begin perform public.no_calendar_feed_failed(l,'https://secret.example.com/token');
 exception when check_violation then ok:=true; end;
 if not ok then raise exception 'free text accepted as error code'; end if;
 reset role;

 perform set_config('request.jwt.claim.sub',u::text,true);
 set local role authenticated;
 select * into r from public.no_calendar_feed_status(l);
 if r.status<>'error' or r.last_error<>'timeout' or r.day_count<>3 or r.last_synced_at is null
  then raise exception 'status after failure'; end if;

 -- Replacing the link waits for a good fetch; old days stay until then.
 perform public.no_calendar_feed_save(l,sealed||'x','new.example.com');
 select * into r from public.no_calendar_feed_status(l);
 if r.status<>'pending' or r.last_error is not null or r.host<>'new.example.com'
  then raise exception 'status after replacing'; end if;
 select count(*) into n from public.listing_busy_dates where listing_id=l and source='ical';
 if n<>3 then raise exception 'replacing removed days'; end if;

 -- Disconnecting removes the imported days and nothing else.
 perform public.no_calendar_feed_remove(l);
 select count(*) into n from public.no_calendar_feed_status(l);
 if n<>0 then raise exception 'link kept after remove'; end if;
 reset role;
 if exists(select 1 from public.listing_busy_dates where listing_id=l and source='ical')
  then raise exception 'imported days kept after remove'; end if;
 if not exists(select 1 from public.listing_busy_dates where listing_id=l and date=d0 and source='manual')
  or not exists(select 1 from public.listing_busy_dates where listing_id=l and date=d0+1 and source='booking')
  then raise exception 'remove deleted a manual or booked day'; end if;

 -- Deleting a listing deletes its link.
 delete from public.listings where id=m;
 if exists(select 1 from public.no_calendar_feeds where listing_id=m) then raise exception 'link outlived listing'; end if;
end $test$;
rollback;
