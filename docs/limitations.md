# Known limitations

These are unfinished on purpose. They are not hidden behind a success message.

- Card payments, international payments, SMS, WhatsApp, email, push, Google Maps, and Google sign-in do nothing until the variables in `docs/integrations.md` are set and a real message or payment has been observed. Health and public config show the flags.
- Manual bank transfer cannot show an account number until `company.bank.accountNumber` is saved.
- Refunds are recorded as requested. The API does not move the money.
- Provider payouts are ledger entries. There is no payout file to a bank.
- There is no foreign-exchange conversion. Service prices are in the currency stored on the service, INR in the seed.
- Video consultations are not integrated.
- The mobile app signs in and lists customer requests. It does not yet cover visits, emergencies, provider jobs, or the manager and admin portals. The access token is kept in memory for the session, not in the device secure store.
- Hindi covers a few navigation labels. Other locales fall back to English.
- Redis is not connected to a job queue. One API process runs the schedules. Run a single replica until that changes.
- The upload middleware is still `multer` 1.x, which has a published advisory. Move to `multer` 2 before a public launch.
- Google sign-in places the access token in the callback URL for a moment. The page then removes it. Prefer a one-time code before a public Google launch.
- The web portals typecheck, and the unit tests pass. They have not been clicked through in a browser against a running API. This machine has PostgreSQL 16 listening on port 5432, but it rejected the `apniva` user from `docker-compose.yml`, and Docker itself is not installed. Set `DATABASE_URL` to a user that can create the `apniva` database, run `npm run db:deploy` and `npm run db:seed`, then walk through registration, a property, a parent, a booking, a quotation, approval, assignment, completion, a visit report, a payment confirmation, and a support ticket before calling a release done.
- Release 2 and 3 items from the product brief are represented in the schema and screens where noted: office requests, rent, subscriptions, support, and earnings exist. Predictive maintenance, recommendations, and multi-country operating companies are not built. Countries of residence beyond the seeded list can be added in the database. Service delivery cities are the seeded Indian cities.
