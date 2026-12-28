# NordicOccasions · Remaining launch work

Updated 28 December 2026. The site is still in private preview. Keep live messaging off until explicitly activated.

## Phase 5C · Recovery

- [x] Recover both marketplace migrations and rehearse all 18 migrations with seven SQL tests in a rolled-back scratch schema.
- [x] Prepare an encrypted backup job, S3 profiles and a nightly timer. Test synthetic file recovery through a local S3 simulator.
- [ ] Choose an independent private destination, retention policy, trusted runner and offline recovery key custodians. See the [runbook](ops/recovery/README.md).
- [ ] Run the PostgreSQL and media job against staging with real tools, restore to a disposable project, and measure recovery time. Test Auth, permissions and both private media flows.
- [ ] Confirm the first verified production backup, then activate scheduling and failure alerts. Repeat restoration drills after schema changes.
- [ ] Decide on Supabase Pro for managed backups and compromised-password screening. Uploaded files still require independent coverage.

## Privacy and accounts

- [ ] Finalise the draft privacy notice, legal entity, contact email, lawful bases for processing including allergies, supplier agreements, transfers, retention and deletion procedures.
- [ ] Test export, partner removal, photo cleanup and account deletion with disposable accounts and a real private album. Establish a manual process for supplier and administrator requests.
- [ ] Verify registration, production email confirmation and password reset with domain email. Confirm administrator access for supplier approvals.

## Phase 6 · Performance

- [ ] Measure mobile load times, images and JavaScript. Test seating, guest import and planning with 300 synthetic guests.

## Phase 7 · End-to-end rehearsal

- [ ] Test separate couple, partner, guest, caterer, supplier and admin accounts. Include RSVP edits, seating updates, revocation, approvals, offer comparison and recovery.

## Phase 8 · Supplier readiness

- [ ] Finalise DJ and photographer onboarding, free terms, recruitment copy and privacy-conscious conversion measurement.
- [ ] Verify branded sending and support inboxes. Keep provider delivery in test mode until a controlled pilot is approved.

## Phase 9 · Controlled launch

- [ ] Pilot with a small group of suppliers and couples, review feedback and obtain explicit approval before changing the password gate or sending outreach.
