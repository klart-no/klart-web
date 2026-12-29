# Private booking rehearsal

This release is for synthetic bookings behind the preview password. Use distinct verified accounts for the wedding owner and a published DJ or photographer. No contract, charge, email or SMS is issued. The inbox checks for new activity on focus and every 30 seconds while visible. The shared email preference stores intent only. Before launch, agree terms and retention, separate test records, and configure an opt-in delivery worker with retries and deduplication.

## Where to look

- The three booking migrations define the records and budget helper, the inbox and enquiry RPCs, and the transition rules respectively. The migration timestamps reflect deployment order.
- SupplierDesk and Inbox in src/components/bookings render the supplier and couple workspaces. Enquiry starts a conversation on a published profile or from a marketplace bid. BookingCard uses Quote and Conversation for the two forms.
- The existing BookingCalendar shows unavailable dates. Calendar in hub/Controls handles manual blocks. Automatic reservations use their own source. There is no external calendar sync.
- The agreement lives in no_bookings. A linked budget quote drives the checklist and schedule. Manually editing the budget cannot change an agreement. After a conflicting manual booking, reconcile the budget first.
- A booking belongs to one listing and covers its start date. Earlier finish times mean the next morning. The preview permits one confirmed supplier per service, couple and date. Moving a wedding does not reschedule a booking. Cancel by mutual agreement and send a new request.
- Booking events contain the message or proposed terms and identify the recipient. Only the two participants see the conversation. The account export uses the same projections. Wedding deletion cascades through the records and releases calendar blocks. Do not use this retention model for signed contracts.

## Rehearsal

Run tests/bookings.sql on a disposable migrated database. In the browser, open a published profile as a wedding owner, pick the wedding date, and send a test enquiry. As supplier open Min bedrift → Forespørsler and quote a total with times and terms. In Mitt bryllup → Leverandører → Mine tilbud request the booking. The supplier confirms availability before the couple confirms the exact proposal. Check the calendar, budget, checklist and run sheet. Try a price revision and cancellation. Confirm that an unrelated account sees no conversation and an independent manual block remains intact.
