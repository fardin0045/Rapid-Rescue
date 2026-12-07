# Taka formatting — current implementation

This file supersedes the earlier frontend-only display patch notes.

RapidRescue now uses **BDT Taka values end-to-end** for all financial fields. For example, `baseFareTaka: 300`, `perKmTaka: 25`, `finalTotalTaka: 475.50`. The frontend uses `formatTaka(475.50)` → `৳475.50`. All financial calculations use temporary integer hundredths internally to ensure accurate rounding to two decimals.

This is **not** a safe copy-paste-only UI fix on an existing database. Read **`README_TAKA_MIGRATION.md`** and migrate the existing Atlas amounts before starting the new backend; replace any old private `.env` tariff keys and values too. The earlier no-backend-change instructions do not apply to this version.
