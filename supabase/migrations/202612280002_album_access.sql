-- The date includes the whole final day in Europe/Oslo.
-- Keep existing albums open. Closing access leaves private photos intact.
alter table public.no_weddings
  add column album_until date,
  add column album_closed boolean not null default false;
