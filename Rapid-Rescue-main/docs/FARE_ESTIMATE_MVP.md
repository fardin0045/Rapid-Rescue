# RapidRescue platform fare and invoice workflow

## Platform policies

`PlatformFarePolicy` is stored per ambulance type (`basic`, `advanced`). Only the administrator can change these values. Provider endpoints cannot mutate tariffs.

All monetary fields are BDT Taka values with up to two decimal places. Initial values are examples and must be approved before public use:

| Type | Base | Per billable km | Minimum |
|---|---:|---:|---:|
| Basic | ৳300 | ৳25 | ৳300 |
| Advanced | ৳500 | ৳40 | ৳500 |

Initial commission: 1000 basis points (10%).

## Estimate calculation

1. Resolve the nearest listed hospital unless the driver selects another destination.
2. Request a driving route from the patient to the destination.
3. If OSRM is unavailable, use the existing fallback and label the distance approximate/straight-line.
4. Round any partial kilometre up to the next billable kilometre.
5. `distance charge = billable km × per-km rate`.
6. `estimated fare = max(minimum fare, base fare + distance charge)`.
7. `estimated commission = round(estimated fare × 10%, 2 decimal places)`.
8. `estimated provider share = estimated fare − estimated commission`.

The estimate excludes waiting time. If a non-zero waiting rate is configured, the final invoice adds waiting time measured between the driver's `ARRIVED` and `TRANSPORTING` timestamps.

## Invoice creation

- On `COMPLETED`, the backend creates one invoice per assignment.
- The invoice uses the accepted platform quote for the selected destination plus configured/recorded waiting time.
- The saved commission rate is applied to the final invoice total.
- If a quote is missing or invalid, the invoice becomes `NEEDS_REVIEW`; Admin must issue the amount before payment is available.
- Older completed trips can be backfilled once with `npm run backfill:invoices -w server`.

**Important limitation:** This MVP does not yet use a verified odometer or a complete GPS trail to calculate the exact road distance actually driven. The final invoice is based on the accepted route quote, not a certified actual-distance meter. Tolls, taxes, detours, traffic and additional medical services are excluded unless explicitly added through a reviewed process.

## Payment and commission

- Reporter can choose cash or SSLCommerz hosted checkout.
- Cash is marked paid only after the assigned driver confirms actual collection.
- Online is marked paid only after the backend validates the transaction server-to-server with SSLCommerz.
- A unique provider ledger entry is created once per paid invoice.
- Cash: provider owes the platform its commission.
- Online: platform owes the provider its net share.
- Admin records actual settlement references. The ledger does not transfer money automatically.

## Safety and operations

- Pricing failure must never stop SOS or dispatch.
- The nearest directory hospital is not a confirmed receiving hospital.
- Browser GPS requires permission and a foreground browser tab; it is not reliable mobile background tracking.
- For immediate emergencies in Bangladesh, call 999.
