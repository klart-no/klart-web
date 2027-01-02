# Contributing

How we work on NordicOccasions. The product README is in Norwegian; this file is in English so both of us can use it. Run instructions and the full check list are in [README.md](README.md), database setup is in [supabase/README.md](supabase/README.md).

## One change per branch

Each branch does one thing and becomes one pull request, so it can be reviewed and reverted on its own.

- Start from an up-to-date `main`: `git fetch origin && git switch -c <branch> origin/main`.
- Name the branch by type: `feature/<topic>` for new behaviour, `fix/<topic>` for bug fixes, `chore/<topic>` for tooling and maintenance, `docs/<topic>` for documentation only.
- Keep unrelated clean-ups out. If you notice something else, note it and do it in its own branch.
- Do not push to `main`. If git suggests `git push origin HEAD:main`, stop: your branch probably tracks `origin/main`. Publish with `git push -u origin HEAD`.

## Before you open a pull request

Run the checks from the README:

```sh
npm test
npm run lint
npx tsc --noEmit
npm run build
```

GitHub Actions runs lint, the type check and the unit tests on every pull request (`.github/workflows/ci.yml`), and Vercel builds a preview. Both must be green before merging. CI does not run the production build, the private-preview test or the SQL tests, so run those yourself when your change touches them.

Dependabot opens pull requests when a package has a new version. Changes to `package.json`, `package-lock.json` and the Dependabot settings need a review from a code owner (`.github/CODEOWNERS`). Small updates with green checks can be merged; a major version of `next`, `typescript`, `eslint` or `@types/node` is its own piece of work: update it on its own branch, run the build and click through the site in a browser first.

Add tests for new logic. Name new test files `tests/<topic>.test.ts`; `npm test` runs every file that matches `tests/**/*.test.ts`, so nothing needs registering. Format only the files you changed (`npx prettier --write <file>`); do not run the formatter over the whole tree, it creates unrelated diffs.

## Pull requests

- Title: what the change does, in one line.
- Description: what was wrong or missing, what the change does, how you verified it, and anything the reviewer should look at closely. Do not only list file names.
- Ask the other maintainer for review. Merge with a merge commit, as the history already does.
- Delete the branch after merging.

## Languages

There are two separate language lists, in `src/i18n/languages.ts`.

- **The site** (directories, planner, supplier side) is Norwegian (source) and English. Norwegian keeps today's addresses (`/dj`); English gets a prefix (`/en/dj`). Pages live under `src/app/[locale]/`; API routes stay in `src/app/api/`.
- **The guest pages** (invitation, RSVP, wedding card) can be shown in eight languages: Norwegian, English, German, French, Spanish, Tamil, Hindi and Urdu (Urdu is right to left). The guest's language is carried in the link (`/invitasjon?lang=ta#token`) and stored per guest, so the address never changes. A language is offered to couples only when `ready: true`, which means a native reader has reviewed its texts. Do not switch it on before that.

Rules for texts:

- Site texts live in `src/i18n/messages/nb.json` and `en.json`. They must have exactly the same keys and placeholders (a test fails otherwise). Use them with `useTranslations("Namespace")`, or `getTranslations` on the server. See `components/hub/CalendarLink.tsx` for a worked example. New screens use the dictionary from the start; older screens move one area at a time.
- Links come from `@/i18n/navigation` (`Link`, `useRouter`, `usePathname`), not `next/link`, so the visitor stays in their language.
- Only what we write is translated. Text a supplier or couple types is shown as written.
- The password gate in `src/middleware.ts` understands a language prefix only for the public invitation page (`/en/invitasjon`). Do not widen that.

## Environments

Local development talks to the **test** Supabase project. Keep `.env.local` pointed at it.

- `npm run env:status` shows which project `.env.local` points at and catches mistakes such as a `/rest/v1` address or a missing key. It never prints values.
- To switch, keep one file per project: `npm run env:save test` (while `.env.local` points at test), make `.env.live` the same way, then `npm run env:use test` or `npm run env:use live`. The script refuses to copy a file that points at the wrong project or has unsaved changes. These files are ignored by git. Restart `npm run dev` after a switch.
- Vercel keeps Production and Preview values separately. Preview must use the test project.

## Database migrations

Migrations live in `supabase/migrations/` and are applied to the live project, so treat them as history that is never rewritten.

1. **Create the file with the CLI**: `npx supabase migration new <short_name>`. It generates a 14-digit timestamp version (for example `20261228171635_privacy.sql`). The live project records exactly that version, and the CLI compares it with the filename. Do not invent version numbers by hand.
2. **Never edit a migration that has been applied.** Fix mistakes with a new migration.
3. **One migration per change**, with SQL that can run on a database that already has all earlier migrations.
4. **Every new table needs row level security and explicit grants.** New Supabase projects do not give the API roles access to tables by default. Add policies for each role that should have access, and keep privileged logic in `SECURITY DEFINER` functions with `set search_path = ''`.
5. **Add a SQL test** under `supabase/tests/` for new access rules or functions. Wrap it in `begin; ... rollback;` so it leaves no data behind and use synthetic users only.
6. **Test on an empty, disposable Supabase project first**, never on the live one: apply all migrations in order, then run the scripts in `supabase/tests/`.
7. **Use the guarded commands**: `npm run db:test -- dry-run`, then `npm run db:test -- push`; later `npm run db:live -- dry-run` and `npm run db:live -- push`. They show which project is the target and link back to the test project afterwards. Read the dry run list: It should contain only your new file. If it lists older files or errors about missing versions, stop and ask.
8. Never replay old migration files on a populated database.
9. **Apply migrations only with the CLI, and only after the PR is merged.** The order is: merge the PR into `main`, `git pull`, check the linked project, `npx supabase db push --remote --dry-run`, read the list, then `npx supabase db push --remote`. Do not paste migration SQL into the Supabase SQL editor or have an AI tool apply it through the dashboard. Those record the migration under the time you ran it, not the version in the filename, and the next `db push` then refuses with "Remote migration versions not found in local migrations directory". If that happens, stop and ask before running `migration repair`.
10. **Test project first.** Push to the disposable test project and run the SQL tests before the live push. The live push is a separate, deliberate step.

## Secrets and data

- Keep secrets out of git: `.env.local`, service role keys, `SITE_PASSWORD`, database passwords. Do not paste them in issues, pull requests or chat.
- Use invented people and addresses in tests, demos, screenshots and bug reports.
- Leave `INVITATION_DELIVERY` unset while testing.
