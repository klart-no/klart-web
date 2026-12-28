# Mitt bryllup

## Follow a change from the screen to storage

1. `src/app/mitt-bryllup/page.tsx` checks configuration and the availability of the invitation RPC. If only the demo works, check this probe first.
2. `Planner.tsx` observes the account, remounts the session when the user changes and serializes writes. `PlannerAuth.tsx` owns the login, registration and recovery forms.
3. `useWeddingSync.ts` reads the chosen wedding and its guests. The refresh runs every 15 seconds while visible. Guest replies refresh independently of unsaved wedding fields. A remote change to the wedding revision triggers a reload prompt.
4. `Board.tsx` mounts the selected page. The board owns shared guest filters. `useWeddingNavigation.ts` checks draft markers before moving between pages.
5. `weddingWrites.ts` sends changed wedding fields or individual guest updates to Supabase. The revision check prevents an older form from replacing a newer save. The demo uses local storage. Verify that a successful write updates the displayed state and survives a reload.

Three values serve different purposes. `target` is the active wedding owner, which may differ from the signed-in partner. `lastSavedRevision` tracks the server version. `writeGeneration` invalidates reads that overlapped a local save. Preserve these distinctions when changing account switching or background refresh.

## Troubleshooting by feature

| Symptom                               | Screen or action                                                   | Follow the data                                                                                                                                            |
| ------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A link opens the wrong section        | `Navigation.tsx`, `useWeddingNavigation.ts`                        | `src/lib/plannerPages.ts` maps names to permanent numeric hashes. Keep existing hashes when reordering menus                                               |
| Progress or dates look wrong          | `Dashboard.tsx`, `Timeline.tsx`, `Settings.tsx`                    | `weddingProgress.ts` combines task rules, seating and bookings. Check `src/lib/taskCatalog.ts`, `wedding.ts` and `planning.ts`                             |
| Wrong guest count or seat             | `GuestList.tsx`, `guests/`, `GuestExcel.tsx`                       | A row is a household. Totals count people. Seat identity uses household ID plus member slot. See [seating guide](floor/README.md)                          |
| Invitation draft or recipient missing | `Batch.tsx`, `Stationery.tsx`, `invitations/`                      | `useInvitationFlow.ts` tracks the selection and preview revision. `src/lib/invitations.ts` checks shared contact details, eligibility and message content  |
| A send is blocked                     | `src/app/api/utsending/route.ts` and `provider.ts`                 | Check the channel, allowlist, deadline, previous attempts and rolling quota. Reconcile unknown deliveries before retrying                                  |
| Guest response missing                | `src/app/invitasjon/page.tsx`                                      | `api/invitasjon/route.ts` calls `no_rsvp`. Check the latest invitation link, deadline and revision. Then check the guest refresh                           |
| Missing food or seat details          | `Kitchen.tsx`, `src/app/api/catering/route.ts`                     | Check attendance, member consent, slot IDs, link expiry and `no_kitchen`. Seating is optional                                                              |
| Incorrect budget                      | `Budget.tsx`, `budget/useBudget.ts`, `budget/BudgetCategories.tsx` | `src/lib/budget.ts` selects effective costs. Compare the forecast with the simulated guest count. `budget/budgetExport.ts` uses the same calculation rules |
| An offer did not affect the total     | `budget/CostEditor.tsx`, `SupplierList.tsx`, `Offers.tsx`          | An imported quote must be booked to replace the estimate. An unpriced booking retains its estimate. See also `Savings.tsx`                                 |
| Missing supplier times                | `Day.tsx`, `RunSheet.tsx`, `src/lib/runSheet.ts`                   | `program` is visible to guests. `run_sheet` is private. Booked supplier times are derived at render time. The last cell is always the internal program     |
| Photo unavailable                     | `Album.tsx`, `src/app/api/album/route.ts`                          | Check token, pending approval and signed URL expiry. Guests see approved images only                                                                       |

## Compatibility and regression checks

- Standard checklist items have permanent IDs. Older records use the original rule or title until the next edit. New manual items have an explicit null ID. A previously renamed legacy task without an identifiable rule or original title cannot be matched reliably.
- Keep user-set deadlines and completed tasks intact. Only relative deadlines should move when the wedding date changes.
- For a new page, add its label and an unused hash to `plannerPages.ts`, assign its group, render it in the board and extend `tests/planner.test.ts`.
- Use a demo wedding to test the complete journey. Add a household, preview a message, register a manual reply, assign a seat, check the kitchen report, simulate a new guest count and reset it. Reload and check that the plan still contains the saved changes.
- For a real database test, use isolated accounts and synthetic data. Check partner access, stale saves and sign-out separately. Keep delivery disabled.
