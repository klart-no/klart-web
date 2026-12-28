# NordicOccasions recovery runbook

**Prepared, inactive.** No live archive or off-site bucket is provisioned by this repository. No credentials belong in Git, Vercel frontend variables or chat. The site does not run this job.

## Coverage

The job captures a single PostgreSQL data dump of public tables, auth.users, auth.identities and auth.mfa_factors. It includes the 18 application migrations, a Storage inventory and a separate copy of wedding photos and supplier media. It aborts on an unknown bucket, failed command, missing file, changed inventory or failed remote read-back. An empty inventory is valid before the first upload. Monitor unexpected drops in object counts independently.

This is an application recovery set. Also maintain a secure inventory of Supabase configuration, MFA dependencies, OAuth settings, SMTP, redirect URLs, Vercel secrets, DNS and the deployed Git revision. Sessions, external services, provider secrets, custom roles and untracked schema changes are outside this archive. Check schema drift before rollout. Database and media copies are not an atomic snapshot. Quiesce writes when consistency is critical.

## Set up without exposing private data

1. Use an isolated Linux runner with Python 3.12+, OpenSSL 3.5+, rclone and PostgreSQL 17 clients matching the source. Use encrypted scratch storage with space for at least five complete copies. Run as a dedicated unprivileged user. Restrict credentials and working folders to that user. Keep a reviewed, read-only checkout at /opt/nordic-backup.
2. Provision a private S3-compatible bucket outside the source account. Choose an appropriate region and document the processor. Block public access. Enable TLS, versioning and provider-side protection against overwrite/deletion. Scope job credentials to listing, uploading and reading the nordicoccasions prefix, plus multipart operations as needed. Deny deletion, public ACLs and bucket administration. Verify policy using synthetic objects. Decide retention and lifecycle for current and noncurrent versions before the first real run. The job never prunes snapshots.
3. On a separate offline recovery machine generate a protected key and public certificate. Keep two independently secured copies of the private key and passphrase. Distribute only the verified public certificate to the runner, with root-controlled write access. Record expiry and keep previous keys until all matching archives expire.

```sh
umask 077
openssl req -x509 -newkey rsa:4096 -days 730 -subj /CN=NordicOccasions-recovery -keyout offline.pem -out recipient.pem
openssl x509 -in recipient.pem -noout -fingerprint -sha256
```

4. Create a PostgreSQL service entry named nordic_source with TLS verification, direct or session-mode connectivity, an appropriate CA and a protected passfile. Use a dedicated credential with read access to the selected tables, sequences and Storage metadata, including all rows under RLS. Test in staging. Copy rclone.conf.example outside Git and replace placeholders. Use the actual project S3 endpoint. Supabase S3 credentials are privileged. Protect them as server secrets. Never point the vault at the project.
5. Create /etc/nordic-backup/job.env with the paths below. Restrict it to the service. Create the scratch directory before starting. Treat a failed job as sensitive and ensure interrupted jobs leave no readable temporary data.

```ini
PGSERVICE=nordic_source
PGSERVICEFILE=/etc/nordic-backup/pg_service.conf
PGPASSFILE=/etc/nordic-backup/pgpass
RCLONE_CONFIG=/etc/nordic-backup/rclone.conf
RECOVERY_CERT=/etc/nordic-backup/recipient.pem
VAULT_BUCKET=replace-with-approved-bucket
TMPDIR=/var/lib/nordic-backup
```

6. Use the included systemd service first on a disposable source with synthetic records and a test bucket. Verify restoration below. Install the service and timer under /etc/systemd/system only on the approved runner. Run once manually, confirm the remote digest and record it independently in a protected audit log. Enable the timer only after verification. It runs daily at 02:15 UTC. A successful daily schedule targets up to 24 hours of changes at risk. Monitor service failures, missed runs over 26 hours, key expiration, unusual archive sizes and storage costs. Budget for full copies, source verification and remote read-back traffic.

## Rehearsal and recovery

- Run `python3 -B ops/recovery/test_snapshot.py` for synthetic CMS encryption, local S3 transport and corruption checks. It uses placeholder database bytes. It does not test pg_dump.
- Inspect the SQL produced by `python3 ops/recovery/drill.py` before running it on a disposable Supabase database. It uses randomly named scratch tables for Auth and Storage, saves and rolls back each fixture, then rolls back all DDL. Never pipe unreviewed migration SQL into a live project.
- For a real rehearsal, use a separate, empty, compatible Supabase project. Disable outbound mail, invitation delivery, webhooks and public traffic. Restore only with explicit authority. Keep original backups immutable. Check the downloaded object's SHA-256 against the independently recorded digest. Only process trusted archives.
- On the recovery machine run `RECOVERY_KEY=/secure/offline.pem python3 snapshot.py recover /secure/copy.tar.cms /secure/new-directory`. Enter the passphrase locally. The command verifies decryption, the internal manifest and pg_restore readability before writing a new directory. It never connects to the target database.
- Compare Auth schema versions, review migrations and apply them in order to the empty target. Inspect `pg_restore --list records.dump`. Verify the destination independently. Use an isolated, empty restore target with sufficient privileges for managed Auth tables. The insert trigger for new guest replies regenerates seat identifiers and delivery generations. Suspend just that trigger within the import transaction. Leave RLS, foreign keys and other triggers in place. Run the following from the protected extracted folder, with a verified staging-only service definition.

```sh
umask 077
pg_restore --exit-on-error --data-only --no-owner --no-privileges --file=load.sql records.dump &&
psql -X --dbname=service=isolated_restore --single-transaction --set=ON_ERROR_STOP=1 \
  --command='alter table public.no_guests disable trigger no_identity' \
  --file=load.sql \
  --command='alter table public.no_guests enable trigger no_identity'
```

- Stop on incompatible schemas or permissions. Check identity sequences, guest seat slots and delivery generations. Verify the trigger works after the import. Keep the plaintext SQL file on encrypted scratch storage only and remove it after verification.
- Recreate private buckets via Storage, using the MIME and size restrictions in the album and supplier API routes. Upload the recovered media directories under their original keys via the Storage API. Verify object counts and hashes, pending versus approved visibility, supplier ownership and private access. Reconcile deletion requests and revoke outdated links and sessions before reopening. Do not assume existing MFA factors work across projects.
- Compare source and recovered counts, owner boundaries, grants and RLS. Test registration, password reset, wedding edits, RSVP, seating, catering, albums, supplier moderation and exports. Keep production untouched. Record the recovery time, latest recoverable timestamp, discrepancies and sign-off. Securely retire the isolated copy when approved.

[Supabase backups](https://supabase.com/docs/guides/platform/backups) · [Storage credentials](https://supabase.com/docs/guides/storage/s3/authentication)
