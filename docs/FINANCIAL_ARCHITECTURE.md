# RapidRescue financial architecture

## Financial lifecycle

1. A dispatch offer receives a platform-owned `FareQuote` snapshot.
2. The driver accepts one offer; the selected quote is attached to the `Assignment`.
3. If the driver selects a different hospital, a new quote snapshot supersedes the prior accepted quote.
4. On `COMPLETED`, the backend creates one `Invoice` per assignment. The invoice uses the accepted quote plus any configured waiting charge measured from `ARRIVED` to `TRANSPORTING`. If no quote exists, the invoice is `NEEDS_REVIEW` and cannot be paid until Admin issues it.
5. Reporter selects cash or SSLCommerz.
6. Cash is not paid until the assigned driver confirms actual collection. Online is not paid until the backend validates SSLCommerz's validation API response.
7. A single `ProviderLedger` entry is created per paid invoice using a unique `invoiceId` key.
8. Admin records the actual settlement reference and marks the ledger entry settled.

## Core collections

- `PlatformFarePolicy`: active policy per ambulance type, version, effective date, base/per-km/minimum/waiting rates and commission basis points.
- `FareQuote`: immutable quote snapshot associated with dispatch offer or assignment.
- `Invoice`: one final invoice per assignment, line items, final total, saved commission and provider net amounts, invoice and payment states.
- `Payment`: individual cash or SSLCommerz payment attempt, transaction reference, gateway validation details and lifecycle state.
- `ProviderLedger`: one paid-invoice accounting entry, gross, commission, provider net, collection method and settlement direction/status.
- `AdminAuditLog`: administrator action, target, details, timestamp and IP.

## State transitions

### Invoice

- `NEEDS_REVIEW` + `NOT_READY` → Admin issues invoice → `ISSUED` + `UNPAID`
- `ISSUED` + `UNPAID` → payment method selected → `PENDING`
- `PENDING` → verified cash collection or verified gateway success → `PAID`
- failed gateway attempt → `FAILED`; reporter may retry or choose another method after the attempt is no longer pending

### Payment

- Cash: `AWAITING_CASH` → driver confirmation → `PAID`
- SSLCommerz: `INITIATED` → validated gateway success → `PAID`
- SSLCommerz fail/cancel/expiry → `FAILED` / `CANCELLED`

### Provider ledger

- Cash: `PROVIDER_OWES_PLATFORM` with platform commission due.
- Online: `PLATFORM_OWES_PROVIDER` with provider net payable.
- Admin records the real transfer/remittance reference → `SETTLED`.

## Idempotency and safeguards

- `Invoice.assignmentId` is unique: completion cannot create multiple invoices for one assignment.
- `Payment.transactionId` is unique.
- `ProviderLedger.invoiceId` is unique: a repeated gateway callback or cash-confirm request cannot create duplicate ledger rows.
- Gateway success is validated server-to-server. The browser redirect is not trusted as proof.
- If a second payment attempt succeeds after the invoice is already paid, it is flagged for manual refund review; automatic refunds are not implemented.
- The quote and invoice store the commission rate used at creation time. Later policy changes do not rewrite old invoices.

## Accounting example

For a paid invoice of ৳450 at 10% commission:

- Gross paid: ৳450
- Platform commission: ৳45
- Provider net: ৳405

Cash collection: provider holds ৳450 and owes ৳45 to the platform.

Online collection: platform gateway receives ৳450 and owes ৳405 to the provider.

This ledger records the obligation; it does not itself transfer money.
