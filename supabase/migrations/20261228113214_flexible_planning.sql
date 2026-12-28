-- Couples may start before choosing a date. Never substitute a fictional date.
alter table public.no_weddings
 alter column event_date drop not null,
 add column skipped_suppliers text[] not null default '{}',
 add constraint no_deadline_without_date check (event_date is not null or deadline is null),
 add constraint no_skipped_limit check (cardinality(skipped_suppliers) <= 50);
