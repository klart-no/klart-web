# Mitt bryllup

## Installation and upgrades

The 18 migration files use the same version numbers as the live project's migration history, so `supabase migration list --remote` shows every file as applied and `supabase db push` only sends new files. The first two files are the original marketplace migrations reconstructed from the project's schema history; their SQL matches the live definitions apart from a header comment and statement splitting. For a blank disposable Supabase target, provision managed Auth and Storage, then apply the files in filename order. Never replay migrations against an existing database by filename alone. Follow the [recovery guide](../ops/recovery/README.md) and compare definitions before upgrades.

Use the guarded commands, after `npx supabase login`: `npm run db:test -- status|dry-run|push` and `npm run db:live -- status|dry-run|push` (add `--include-all` only when the dry run asks for it). They link the project you name, print which one it is, and link back to the test project afterwards. A live push needs a dry run first and a typed confirmation, so it cannot be run by an AI tool or a script. The project references are in `supabase/projects.json`.

### Baseline checks

Run the following read-only checks as the migration operator after the first two migrations on a fresh installation.

```sql
select to_regclass('auth.users'), to_regprocedure('auth.uid()'),
       to_regclass('storage.objects'), to_regclass('public.listings'),
       to_regclass('public.listing_busy_dates'), to_regtype('public.listing_kind'),
       to_regprocedure('public.search_listings(public.listing_kind,text,date,integer,integer)');
select rolname from pg_roles where rolname in ('anon','authenticated','service_role');
select table_name, column_name, data_type from information_schema.columns
where table_schema='public' and table_name in ('listings','listing_busy_dates')
order by table_name,ordinal_position;
select tablename,policyname,cmd from pg_policies
where schemaname='public' and tablename in ('listings','listing_busy_dates');
select tgname from pg_trigger where tgrelid='public.listings'::regclass and not tgisinternal;
```

Require all three roles and all objects. A missing enum may cause signature lookup to fail. Confirm ownership policies, publication guard and table grants against the baseline. Verify that suppliers can write only their own drafts and cannot self-publish. Never replace missing policies with broad grants.

- listings needs id (UUID), kind, owner_user_id, slug, status, name, region, price_min, price_max, capacity, event_types, about, contact_email, details, reviews, created_at and updated_at. Status must support draft, pending and published. Registration writes through signup/submit.ts.
- listing_busy_dates needs listing_id, date and source. Confirm availability filtering on a known synthetic booked date.
- search_listings returns SETOF listings. The named parameters are p_kind listing_kind, p_region text, p_date date, p_guests integer and p_max_price integer. The last four default to NULL. Budget.tsx and Savings.tsx use this function. Verify the authenticated role can execute it and see published results.

### Migration order

Compare the target's applied migrations with the SQL files before upgrading. Apply only missing changes in filename order. If migration timestamps differ, compare the actual definitions before marking any migration applied. Never replay all scripts on a populated project.

0. 20261206122248 and 20261206131101 install listings and API grants.
1. 20261222115041 and 20261222120742 create planner records, owner policies and studio fields.
2. 20261222155718 and 20261222155828 install supplier media policies and correct the storage path reference.
3. 20261223112652 adds partner access, RSVP revisions, dietary sharing and editorial checks.
4. 20261223115010 and 20261223120905 install the dispatch ledger and rolling quota.
5. 20261223172220 adds seat identity and delivery generations. It replaces earlier dispatch and RSVP functions.
6. 20261223180250 replaces no_guest_identity in place. Apply before deploying the updated RSVP form. The trigger validates submitted slots against prior household members. No existing rows are rewritten.
7. 20261224233530 adds the private run sheet. Supplier columns and notes remain in the wedding JSON.
8. 20261225000022 adds opt-in requests and bids. 20261225002142 adds detailed service requirements and offer comparisons.
9. 20261225124127 adds supplier review history, administrator membership and versioned moderation decisions.
10. 20261228113214 allows an undecided wedding date and records skipped supplier categories.

11. 20261228165653 and 20261228171635 install album expiration, privacy controls and restricted server grants.
12. 20261229130856, 20261229130900 and 20261229130919 add private test bookings (see [bookings.md](bookings.md)).
13. 20261229192336 makes the database refuse a DJ or photographer profile that is sent for review without consent or with missing, misplaced or too few media files (photographers need at least 20 gallery images). Run `tests/supplier_submit.sql` after it.
14. 20261230120348 makes the database refuse unknown keys, wrong types and oversized values in the `details` of a DJ or photographer profile that an account writes itself. Run `tests/supplier_details.sql` after it. A new wizard field needs its key added to the list in a new migration.
15. 20261230133930 adds the encrypted calendar link table `no_calendar_feeds` and the functions that save a link, import busy days (only `source = 'ical'` rows are replaced) and record a failed fetch. The browser roles cannot read the table. Test with `supabase/tests/supplier_calendar.sql`.

Use all scripts under `supabase/tests/` in a disposable environment. `planner_persistence.sql` checks plan data and the RSVP projection. `flexible_planning.sql` checks undated plans. `wedding_market.sql` and `market_details.sql` cover supplier requests and bids. `supplier_hub.sql` covers profile moderation.

After installation run tests/member_slots.sql on the disposable project. It creates synthetic records inside a transaction, checks same-name reordering and attendance changes, then rolls back. Confirm no_identity exists on public.no_guests and the test finishes without an exception. Use two test accounts for the access checks below. Keep invitation sending disabled. A successful isolated SQL test does not check email redirects, Storage or the real marketplace baseline.

Manually registered replies and "Ta med gjester som ikke har svart" in the seating plan need no extra migration. The planner page checks availability of no_invitation before offering signup. Demo data always stays in the current browser.

Set the following variables in Vercel for each intended deployment and rebuild after changing them.

- `SITE_PASSWORD` gates the planner and marketplace. The guest shell, compiled JS and CSS, invitation artwork and token-validated RSVP endpoint are accessible without a preview session.
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` configure the login client.
- `SUPABASE_SERVICE_ROLE_KEY` is for the server only. Never expose it in public variables, logs or the repository.

Enable the email provider and allow the production confirmation redirect to `https://www.nordicoccasions.no/mitt-bryllup`. Add preview domains individually if testing email on a preview deployment.

## Acceptance checks

1. Create a test account, confirm email, sign in and create a wedding.
2. Add a two-seat invitation, download its QR image and scan from another device. The invitation link works without a site password or guest account.
3. Confirm two seats, then change the reply to one. The visible dashboard refreshes within 15 seconds. Verify the per-person budget and counts.
4. Rotate the invitation link. The previous code should fail. Check a past deadline blocks edits.
5. Sign in with a second test account and confirm that the first account's wedding and guest list are inaccessible. Delete test invitations after verification.

Treat the link and QR image as personal invitation credentials. The token stays in the URL fragment until the guest page posts it to the server. Do not include sensitive details in guest messages.

## Supplier registration

Apply 20261222155718_supplier_media.sql and 20261222155828_supplier_media_path.sql in order after the existing listings and listings_grants migrations. They require the listings table, ownership policies and publication guard already installed on Project North Pole. The second migration explicitly uses the storage object path in the draft check.

Enable email sign-up and allow the production confirmation redirects to https://www.nordicoccasions.no/dj/registrer and https://www.nordicoccasions.no/fotograf/registrer. Suppliers can also return to the registration form and log in after confirmation. The server uses the same environment variables as Mitt bryllup. The first authenticated upload provisions the private no-supplier-media bucket. Files are stored under the owner UUID and listing UUID.

Check pending rows in public.listings and review the files referenced by details.media in private Storage. The public DJ and photographer directories load published listings through components/hub/Directory.tsx. Review pending submissions in /admin. Only explicit administrator membership permits moderation.

Smoke test both forms with a confirmed account, including a photographer with 20 images and at least one priced package. Verify that retrying an upload in the same form reuses the draft, only successful uploads advance to pending and a separate account cannot read pending rows or media.

## Group invitations

Apply 20261223115010_wedding_dispatch.sql after wedding_team, then 20261223120905_wedding_batch_limit.sql. Test mode is the default. A test displays the actual per-household link and changes no send flags. Responses submitted through those links are real for signed-in plans, so use the demo for sample replies.

For live groups, configure production-only server variables in Vercel and redeploy. Do not include that password or real invitation links in source control.

- Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM for SMS.
- Set RESEND_API_KEY and RESEND_FROM for email. Use a verified sender and disable click rewriting for these private links.
- Set INVITATION_SENDERS to a comma-separated list of approved Supabase Auth user UUIDs. Each sender must be confirmed and have access to the wedding.
- Only when ready for real, potentially billable delivery, set INVITATION_DELIVERY to live. Leave unset for tests. Each channel also requires all its own variables and production mode.

Test on a controlled recipient before broader use. Select up to 300 at once. Each wedding can reserve up to 300 attempts in a rolling 24 hours across both channels, including reminders and failed attempts. An accepted send records provider acceptance only. One accepted invitation and one reminder are allowed per guest row across both channels. Manual status changes do not reset that protection. The server-only no_dispatch table holds provider references. A definitive failure can be retried. Reserved or unknown attempts stay blocked pending reconciliation with the provider. Never retry an uncertain send without checking its status.

### Restricted SMS rehearsal and pilot

Keep `INVITATION_DELIVERY` unset for rehearsals. In Gjester → Invitasjoner → Velg gjester,
choose Samlet utsending to review the individual messages without dispatching or marking them sent.
Personal links for a signed-in wedding still accept real replies. Fra egen mobil opens one phone
draft at a time and requires a separate manual confirmation. Use separate test households for the
two real sending methods. A sent or answered invitation is excluded from new invitations.

For an explicitly approved, billable Norwegian pilot only, configure the production Twilio settings
above, restrict `INVITATION_SENDERS` to the confirmed pilot account, set
`INVITATION_PILOT_NUMBERS` to 1–10 comma-separated consenting mobile numbers in +47 format
(no internal spaces), and use `INVITATION_DELIVERY=sms-pilot`. Redeploy. Never commit these values.
The server rejects the whole batch before reservation if any destination is outside the list.
Email stays disabled. The list limits destinations, not cumulative spend or reminders.
Check provider outcomes before retrying. Remove the pilot settings and redeploy after the test.
