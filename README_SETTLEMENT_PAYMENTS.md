# RapidRescue — Provider/Admin Settlement Payments

## Scope

This update adds a manually verified *external transfer* settlement workflow, not a bank or mobile-wallet payment gateway. No money is transferred by these screens. Do not mark transactions confirmed before funds have been independently verified.

### Provider → Admin (cash-trip commission)

1. Provider opens **Finances** and checks commission due per invoice.
2. Provider sends payment externally to the verified RapidRescue destination.
3. Provider submits amount, payment method and the real transaction/receipt reference.
4. The submitted record stays **PENDING**, without reducing the balance.
5. Admin opens **Finance → Commission remittances awaiting verification** and checks actual receipt independently, then **Verify received** or **Reject** (a rejection requires a reason).
6. Verified transfers deduct from the invoice's commission balance. Partial payments leave the remainder **OPEN**.

### Admin → Provider (online-trip payout)

1. Provider configures an account under **Service profile → Payout account**.
2. Admin opens **Finance → Provider payouts & outstanding settlement ledger**, locates the online-trip row, and sees the provider's payout details.
3. Admin transfers the money externally via bank/bKash as arranged.
4. Only *after* actual payment, admin enters amount, method and transfer reference, explicitly confirms the real transfer, and clicks **Record completed payout**.
5. The transaction is recorded **CONFIRMED** and decreases the outstanding payout; partial payments remain OPEN.

### Configuration

Add these optional nonsecret values to your existing server environment (`.env` locally and Render environment variables when deployed):

```
PLATFORM_COMMISSION_BKASH=
PLATFORM_COMMISSION_BANK=
```

Use only official verified receiving details. If they are absent, the provider screen displays a warning instead of inventing an account. Keep all existing MongoDB Atlas, SSLCommerz and deployment environment values unchanged.

### Data changes

- New `SettlementTransfer` MongoDB collection (records payment attempts, references, verification and amounts).
- Existing `ProviderLedger` gains `settledUnits` (integer hundredths of Taka, defaults to zero). Legacy SETTLED rows remain settled.
- Existing `Provider` gains optional `payoutMethod`, `payoutAccountName`, and `payoutAccountNumber`.
- MongoDB indexes initialize with the app's existing models; no destructive migration is required.
- Backend creates/updates ledger balances and transfer records together in MongoDB transactions (MongoDB Atlas replica set supported).
- The old direct admin `/admin/ledger/:ledgerId/settle` route is **retired** to prevent bypassing transfer records.

### Endpoints

Provider:
- `GET /api/providers/me/finance`
- `GET /api/providers/me/settlements`
- `POST /api/providers/me/settlements/commission`
- `PATCH /api/providers/me` (includes optional payout-account settings)

Admin:
- `GET /api/admin/ledger`
- `GET /api/admin/settlements`
- `POST /api/admin/settlements/payouts`
- `PATCH /api/admin/settlements/:transferId/review`

### Merge into existing deployed project

Extract the PATCH ZIP **directly inside your existing project root** (`C:\projects\Rapid-Rescue`): it contains `client/`, `server/` and this README at the top level, **not** an extra `Rapid-Rescue-main/` folder. Keep your existing `.git/`, `.env`, `.env.local` and any newer unrelated changes. Review any conflicting files against your working copy. Existing driver payroll stays untouched.

Use `git diff`, run `npm install` if dependencies are missing, `npm test`, `npm run build`, and test both provider and admin finance flows locally before pushing to your connected GitHub deployments. If deployment uses separate front/back service roots, deploy **both** updated sides.

### Operational cautions

- The app does not verify bKash/bank transfers automatically. A transaction reference or uploaded proof is not independent confirmation of funds. Admin must check the real receiving account.
- Provider payout-account details should be verified before the admin transfers funds. Never ask for an OTP or PIN.
- The payment and invoice pages are financial records; don't treat them as a live gateway or disbursement system.
- This implementation has been syntax-checked and existing fare/invoice unit tests passed, but a full dependency installation and browser/Atlas integration run were not completed in the authoring environment. Perform local and staging tests before use with real money.
