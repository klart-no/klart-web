# Free wedding marketplace

Apply 20261225000022_wedding_market.sql and 20261225002142_market_details.sql in order after the wedding and listing migrations. See the [complete migration sequence](README.md).
The owner publishes under Mitt bryllup → Leverandører → Mine tilbud. The demo runs locally
and generates two fictional offers. Live data comes only from Supabase.
Suppliers sign in at /leverandor/oppdrag using the account owning a published
listing. There are no notifications, fees, automatic bookings or transfers.

## Troubleshooting

- Missing opportunities: check the listing owner, publication status, service,
  busy dates and dashboard filters. Owners and wedding partners cannot bid.
  Closed requests, changed wedding dates, elapsed deadlines, prior submissions
  and five bids remove the opportunity from the feed.
- Missing savings: import into the corresponding budget item and confirm
  all costs in the quote editor. The wedding total changes when marked booked.
  This is a private planning status. It does not confirm revenue or a contract.
- Privacy: no direct client table access. The feed exposes the consented brief
  and each supplier's own bids. Avoid personal data in free text. Closing stops
  new bids. Deleting removes the request and bids, except previously imported
  budget copies. The owner initiates contact in their own email client.
- Regression checks: use an isolated test database. Run tests/wedding_market.sql
  inside BEGIN and ROLLBACK only. The fixtures require a database admin.
