# Mitt bryllup

Run the migration in `migrations/202612220001_wedding_planner.sql` once in the NordicOccasions Supabase project. It creates two new tables, two owner policies and a restricted function. The application checks this function before offering signup. Demo data always stays in the current browser.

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
