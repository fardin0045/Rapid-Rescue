# RapidRescue MVP test plan

## Automated checks

```powershell
node --test server/src/tests/*.test.js
npm run build
```

## Multi-role acceptance test

### Setup

- Connect MongoDB Atlas using the root `.env`.
- Seed hospital directory and platform fare policies.
- Create the admin account using `seed:admin`.
- Use separate browser profiles for Reporter, Driver, Provider and Admin because authentication uses a single session cookie per browser profile.

### Access control

- Reporter cannot call `/api/admin/*` or `/api/providers/*`.
- Provider cannot approve itself or other providers.
- Driver cannot access another driver's offers, assignments or cash payments.
- Public registration cannot create an admin or driver account.
- Pending/suspended drivers cannot log in or receive dispatch offers.

### Dispatch and trip

- Approved provider adds a ready ambulance and a driver.
- Admin approves the driver.
- Driver shares fresh foreground GPS and goes online.
- Reporter submits a new SOS within the dispatch search radius.
- Driver receives an offer and sees its fare quote.
- Reporter sees the available estimate range and then the accepted quote.
- Only one driver can accept a broadcast offer.
- Driver advances `ASSIGNED → EN_ROUTE → ARRIVED → TRANSPORTING → COMPLETED` in order.
- Driver selects a hospital before transport.

### Invoice and cash

- Completing a trip creates exactly one invoice.
- Invoice total matches the accepted quote snapshot.
- If no quote exists, invoice is `NEEDS_REVIEW` and cannot be paid.
- Admin issues the reviewed invoice.
- Reporter chooses cash; invoice becomes `PENDING`.
- Driver confirms cash collection after completion; invoice and payment become `PAID`.
- Exactly one provider ledger row exists for the invoice.
- Provider sees gross, commission, net share and open settlement direction.
- Admin records settlement reference; ledger becomes `SETTLED`.
- Repeating cash confirmation does not create a second ledger row.

### SSLCommerz sandbox

- Configure sandbox Store ID and Store Password on the backend only.
- Configure `PUBLIC_API_URL` as a reachable HTTPS address and `CLIENT_ORIGIN` as the frontend origin.
- Start online payment from a completed invoice.
- Confirm hosted checkout opens.
- Complete a sandbox payment and verify the backend calls the validation API.
- Confirm invoice, payment, provider ledger and Reporter UI update.
- Test failed, cancelled and expired attempts.
- Test duplicate callbacks and ensure only one ledger row is created.
- Test an unexpected second successful payment; it must be flagged for manual refund review.

## Manual production-readiness checks not covered by this test plan

Payment-provider approval, real bank settlement, refund execution, chargeback/dispute handling, provider contracts, hospital availability verification, mobile background GPS, production load, backups, security testing and legal/regulatory approval must be tested separately.
