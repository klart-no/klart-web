-- The language a guest's invitation, reminder and RSVP page are shown in. It is
-- set by the couple (per guest) and travels in the invitation link. Only the
-- eight languages the site supports are accepted.
alter table public.no_guests
  add column language text not null default 'nb'
  check (language in ('nb','en','de','fr','es','ta','hi','ur'));
