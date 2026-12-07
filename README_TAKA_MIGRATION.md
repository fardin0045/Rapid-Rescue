# RapidRescue — Taka-only financial model

The uploaded project has been refactored so all financial **API fields, MongoDB schema fields, pricing forms, invoices, payments, financial ledgers, and UI** use BDT Taka (৳) values. For example, a base fare is `baseFareTaka: 300` and `finalTotalTaka: 475.50`.

**Important:** This changes the shape and scale of existing monetary data. You must migrate existing MongoDB Atlas records **before starting the new server**. This update does not make any remote changes automatically.

## Safe migration sequence

1. Stop both the currently deployed Express backend and all writers to Atlas. Complete/reconcile pending payments first: do not switch versions while any SSLCommerz callback or cash collection is in progress.
2. Take a verified Atlas snapshot or export of the current database; keep it in secure storage. Do not commit it or the `.env` file.
3. Save this source and keep the original code/ZIP available for rollback. Keep the existing `MONGODB_URI` in your private root `.env`.
4. Run `npm install` if you have not installed dependencies. From the project root, run `npm run migrate:taka -w server`. This is a **dry run** and prints affected record counts without changing the database.
5. Run `npm run migrate:taka -w server -- --apply` **only after backing up Atlas and stopping writers**. The script renames financial fields and divides existing stored values by 100; it covers pricing policies, accepted fare quotes, invoices and line items, payments, provider ledger, and monetary audit log details.
6. Run `npm run migrate:taka -w server` again. Every collection count must be **zero**. Start the updated backend and frontend together. Do not run an older deployment against the migrated DB.
7. Validate an existing invoice and a paid settlement against the backup, then make a **new test SOS → hospital → invoice → cash/online sandbox payment**. Only then resume normal traffic.

**Initial environment values (Taka):** `FARE_BASIC_BASE_TAKA=300`, `FARE_BASIC_PER_KM_TAKA=25`, `FARE_BASIC_MINIMUM_TAKA=300`, `FARE_ADVANCED_BASE_TAKA=500`, `FARE_ADVANCED_PER_KM_TAKA=40`, `FARE_ADVANCED_MINIMUM_TAKA=500`, `FARE_WAITING_PER_MINUTE_TAKA=0`. Update any private `.env` values from the previous key names and divide old integer amounts by 100; keep commission basis points unchanged.

**Payments:** SSLCommerz still receives BDT numbers such as `475.50` and compares verification responses to the expected Taka amount using a two-decimal-safe calculation. Commission remains the same 10% by default. No automatic provider payouts or collections are added by this terminology change.

**Rollback:** Restore the Atlas backup and deploy the original matching code together. Simply reverting code against a migrated database is unsafe.
