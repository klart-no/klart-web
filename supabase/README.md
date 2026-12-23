# Mitt bryllup

Run **both** migrations once, in this order, in the NordicOccasions Supabase project (SQL editor):

1. `migrations/202612220001_wedding_planner.sql`: two new tables, two owner policies and a restricted function.
2. `migrations/202612220002_wedding_studio.sql`: invitation design, seating plan and photo album columns. Without it, saving designs, seating plans and albums fails.

Manually registered replies and "Ta med gjester som ikke har svart" in the seating plan need no extra migration. The application checks this function before offering signup. Demo data always stays in the current browser.

Set the following variables in Vercel for each intended deployment and rebuild after changing them.

- `SITE_PASSWORD` gates the whole site, including invitations.
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` configure the login client.
- `SUPABASE_SERVICE_ROLE_KEY` is for the server only. Never expose it in public variables, logs or the repository.

Enable the email provider and allow the production confirmation redirect to `https://www.nordicoccasions.no/mitt-bryllup`. Add preview domains individually if testing email on a preview deployment.

## Acceptance checks

1. Create a test account, confirm email, sign in and create a wedding.
2. Add a two-seat invitation, download its QR image and scan from another device. During private preview the site password is required. No guest account is needed.
3. Confirm two seats, then change the reply to one. The visible dashboard refreshes within 15 seconds. Verify the per-person budget and counts.
4. Rotate the invitation link. The previous code should fail. Check a past deadline blocks edits.
5. Sign in with a second test account and confirm that the first account's wedding and guest list are inaccessible. Delete test invitations after verification.

Treat the link and QR image as personal invitation credentials. The token stays in the URL fragment until the guest page posts it to the server. Do not include sensitive details in guest messages.

## Supplier registration

Apply 202612220003_supplier_media.sql and 202612220004_supplier_media_path.sql in order after the existing listings and listings_grants migrations. They require the listings table, ownership policies and publication guard already installed on Project North Pole. The second migration explicitly uses the storage object path in the draft check.

Enable email sign-up and allow the production confirmation redirects to https://www.nordicoccasions.no/dj/registrer and https://www.nordicoccasions.no/fotograf/registrer. Suppliers can also return to the registration form and log in after confirmation. The server uses the same environment variables as Mitt bryllup. The first authenticated upload provisions the private no-supplier-media bucket. Files are stored under the owner UUID and listing UUID.

Check pending rows in public.listings and review the files referenced by details.media in private Storage. These forms handle intake only. The catalogue pages still use their existing example data.

Smoke test both forms with a confirmed account, including a photographer with 20 images and at least one priced package. Verify that retrying an upload in the same form reuses the draft, only successful uploads advance to pending and a separate account cannot read pending rows or media.

## Group invitations

Apply 202612230002_wedding_dispatch.sql after wedding_team, then 202612230003_wedding_batch_limit.sql. Test mode is the default. A test displays the actual per-household link and changes no send flags. Responses submitted through those links are real for signed-in plans, so use the demo for sample replies.

For live groups, configure production-only server variables in Vercel and redeploy. Keep the production gate in mind. A guest still needs the site's password. Do not include that password or real invitation links in source control.

- Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM for SMS.
- Set RESEND_API_KEY and RESEND_FROM for email. Use a verified sender and disable click rewriting for these private links.
- Set INVITATION_SENDERS to a comma-separated list of approved Supabase Auth user UUIDs. Each sender must be confirmed and have access to the wedding.
- Only when ready for real, potentially billable delivery, set INVITATION_DELIVERY to live. Leave unset for tests. Each channel also requires all its own variables and production mode.

Test on a controlled recipient before broader use. Select up to 300 at once. Each wedding can reserve up to 300 attempts in a rolling 24 hours across both channels, including reminders and failed attempts. An accepted send records provider acceptance only. One accepted invitation and one reminder are allowed per guest row across both channels. Manual status changes do not reset that protection. The server-only no_dispatch table holds provider references. A definitive failure can be retried. Reserved or unknown attempts stay blocked pending reconciliation with the provider. Never retry an uncertain send without checking its status.
