> **Taka-only financial field update:** If upgrading an existing RapidRescue MongoDB database, read `README_TAKA_MIGRATION.md` before running this source.

# RapidRescue — Emergency Ambulance Response Platform

RapidRescue is a full-stack MVP for coordinating emergency ambulance requests in Bangladesh. It includes reporter, driver, provider and administrator workspaces; geolocation-based dispatch; trip tracking; platform-controlled fare estimates; trip invoices; cash and SSLCommerz payment workflows; provider commission accounting; and administrative operations.

> **Important safety and deployment notice:** This repository is a development/MVP system, not a certified emergency-dispatch service. It does not guarantee ambulance coverage, hospital acceptance, emergency response times, traffic priority, or continuous mobile background tracking. Do not advertise it as a live public emergency service until ambulance providers, hospitals, dispatch operations, security, privacy, regulatory requirements, payment settlement and production reliability have been independently verified. In Bangladesh, call **999** for immediate emergency assistance.

## Technology

- Frontend: React, Vite, React Router, Tailwind CSS v4, Leaflet, Socket.IO client
- Backend: Node.js 22+, Express 5, Mongoose 9, MongoDB Atlas, Socket.IO
- Authentication: server-side sessions in HttpOnly cookies, bcrypt password hashes, role authorization
- Payments: cash collection workflow and SSLCommerz hosted checkout integration
- Currency: BDT, stored as BDT Taka with two decimal places

## Project structure

```text
Rapid-Rescue/
├── client/
│   └── src/
│       ├── app/                 # Router and protected role routes
│       ├── components/          # Shared layout, maps and UI primitives
│       ├── features/
│       │   ├── auth/            # Login and registration
│       │   ├── home/            # Public landing pages and assets
│       │   ├── reporter/        # SOS, history, incident tracking
│       │   ├── driver/          # Offers, trip controls, driver history
│       │   ├── provider/        # Fleet, drivers, operations and finance
│       │   ├── admin/           # Approvals, requests, pricing, finance, audit
│       │   └── payments/        # Invoice payment and gateway result pages
│       ├── hooks/
│       ├── services/            # API, geolocation and realtime clients
│       ├── styles/
│       └── utils/
├── server/
│   ├── data/                    # Hospital directory and attribution
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── models/              # User, fleet, dispatch, fare, invoice, payment, ledger
│       ├── routes/
│       ├── seeds/
│       ├── services/            # Dispatch, routing, fare, invoice, payment
│       ├── sockets/
│       ├── tests/
│       └── validation/
└── docs/                        # Setup, architecture and test guides
```

## Requirements

- Node.js **22.12 or newer**
- npm 10 or newer
- MongoDB Atlas replica-set URI (the dispatch assignment workflow uses MongoDB transactions)
- A public HTTPS API URL and SSLCommerz merchant credentials only if testing hosted online payments

## Windows installation

1. Extract the project ZIP into a folder such as `C:\projects\Rapid-Rescue`.
2. Copy `.env.example` to `.env` in the project root.
3. Set `MONGODB_URI` to your existing MongoDB Atlas connection string. Do not share or commit `.env`.
4. Install dependencies from the project root:

   ```powershell
   npm install
   ```

5. Import hospitals if the hospital collection is not populated:

   ```powershell
   npm run seed:hospitals -w server
   ```

6. Initialize platform fare policies:

   ```powershell
   npm run seed:pricing -w server
   ```

7. If your database already contains completed trips from before invoice support was added, create their invoice records once:

   ```powershell
   npm run backfill:invoices -w server
   ```

8. Set a unique administrator email and a password of at least 12 characters in `.env`, then create the administrator:

   ```powershell
   npm run seed:admin -w server
   ```

9. Start the frontend and backend:

   ```powershell
   npm run dev
   ```

   Or use two terminals:

   ```powershell
   npm run dev -w server
   npm run dev -w client
   ```

10. Open the Vite URL printed in the terminal (normally `http://127.0.0.1:5173`). Use the same host consistently in every browser profile so cookies and realtime connections remain consistent.

## Account and role workflow

### Reporter

- Self-registers as a reporter.
- Shares GPS or selects a location manually.
- Creates an emergency request and follows dispatch, driver location and trip progress.
- Sees the available fare estimate while drivers are being contacted.
- After the driver completes the trip, sees the issued invoice and chooses cash or online payment.

### Provider

- Self-registers as an ambulance provider.
- Remains pending until an administrator approves the provider.
- After approval, registers ambulances and creates driver accounts.
- Driver accounts remain pending until administrator approval.
- Manages fleet readiness, drivers, response history and finance records.

### Driver

- Is created by an approved provider and linked to an ambulance.
- Cannot log in or receive dispatch offers until both driver and provider are approved.
- Shares foreground browser GPS, goes online, accepts/declines offers, selects a destination hospital and advances trip stages.
- Sees fare information and confirms cash only after actually receiving it from the reporter.

### Administrator

- Is created only through the private `seed:admin` script; public registration cannot create admin users.
- Approves/suspends providers and drivers.
- Monitors emergency requests and platform activity.
- Manages platform fare rates and commission.
- Reviews invoices that could not be automatically priced.
- Reviews payment transactions and records provider/platform settlement references.
- All key administrative changes are recorded in the admin audit log.

## Platform fare policy

Starter policies are editable in the Admin → Fare settings area. These defaults are examples only; they are not approved ambulance tariffs.

| Ambulance type | Base fare | Per billable km | Minimum fare |
|---|---:|---:|---:|
| Basic | ৳300 | ৳25 | ৳300 |
| Advanced | ৳500 | ৳40 | ৳500 |

The initial commission is 10% (1000 basis points). Fare values are stored as BDT Taka with two decimal places. Each quote snapshots the policy values at the time of quoting, so changing rates does not rewrite accepted quotes or already-issued invoices. Partial kilometres are rounded up.

### Invoice basis and limitations

The MVP issues the final invoice using the accepted platform quote for the selected hospital route. This creates a consistent agreed amount for the MVP and prevents the UI from leaving a completed trip as an estimate. It is **not** a certified meter based on every GPS point actually driven. Waiting time between the driver's `ARRIVED` and `TRANSPORTING` stages is added to the final invoice only when a non-zero platform waiting rate is configured. Tolls, taxes, traffic, detours and additional medical services are not included. Do not represent this quote-based invoice as an actual-distance meter.

If a fare quote was unavailable when the trip completed, the system creates a `NEEDS_REVIEW` invoice. An administrator must enter and issue the final amount before the reporter can pay.

## Payment setup

### Cash

1. Reporter selects cash on the completed-trip invoice.
2. The invoice becomes `PENDING` with method `CASH`.
3. Reporter pays the driver directly.
4. Driver opens Trip history and confirms cash only after receiving it.
5. The backend marks the invoice and payment `PAID` and creates one provider-ledger entry.

Cash accounting: the provider has collected the gross fare and owes the platform the commission amount. The admin records the commission remittance reference when it is actually received.

### SSLCommerz online checkout

Add the following server-side values to `.env` using your SSLCommerz **sandbox** merchant credentials first:

```env
SSLCOMMERZ_STORE_ID=your_sandbox_store_id
SSLCOMMERZ_STORE_PASSWORD=your_sandbox_store_password
SSLCOMMERZ_IS_LIVE=false
PUBLIC_API_URL=https://your-public-https-api.example.com
CLIENT_ORIGIN=https://your-frontend.example.com
```

- `PUBLIC_API_URL` must be publicly reachable over HTTPS so SSLCommerz can call the success/fail/cancel/IPN endpoints. `localhost` and `127.0.0.1` are not reachable by the payment gateway. Use a properly secured temporary HTTPS tunnel only for controlled testing, or deploy the API to a test environment.
- `CLIENT_ORIGIN` must be the exact frontend origin.
- Never place merchant credentials in React/Vite variables or commit them.
- The backend initializes hosted checkout and validates the gateway transaction against SSLCommerz's validation API before marking an invoice paid.
- A successful browser redirect alone is not considered payment proof.
- If a gateway payment succeeds after another method already paid the invoice, the extra transaction is flagged for manual refund review. The application does not automatically issue refunds.
- Configure sandbox test cards and merchant settings using your SSLCommerz merchant documentation. Switch `SSLCOMMERZ_IS_LIVE=true` only after live merchant approval and a production security review.

### Commission and provider settlement accounting

For every paid invoice:

- `gross` = amount paid by the reporter
- `platformCommission` = gross × saved commission rate
- `providerNet` = gross − platform commission

The provider ledger direction depends on collection method:

- **Cash:** `PROVIDER_OWES_PLATFORM` — provider collected the gross amount; commission is due to RapidRescue.
- **Online:** `PLATFORM_OWES_PROVIDER` — platform gateway collected the gross amount; provider net is payable to the provider.

The Admin settlement action records a reference and marks the ledger row settled. It does not initiate a bank transfer. Actual disbursements/remittances must occur through the organization's bank or payout process and be reconciled outside this MVP.

## Main API areas

- `/api/auth` — register, login, logout, session
- `/api/emergencies` — reporter SOS, incident history and tracking
- `/api/drivers` — driver GPS, availability, offers and trip stages
- `/api/providers` — fleet, drivers, response history and provider finance
- `/api/admin` — approvals, platform operations, pricing, invoices, settlements and audit
- `/api/invoices` — reporter invoice retrieval and payment method selection
- `/api/payments` — cash confirmation and online checkout initiation
- `/api/payments/sslcommerz` — public gateway callbacks with server-side validation

## Verification

From the project root:

```powershell
node --test server/src/tests/*.test.js
npm run build
```

Then test the multi-role workflow using separate browser profiles:

1. Create a provider account and approve it in Admin.
2. Provider adds an ambulance and creates a driver account.
3. Admin approves the driver.
4. Driver logs in, allows GPS and goes online.
5. Reporter creates a fresh SOS near the driver's location.
6. Driver receives and accepts the offer; both sides see the quote.
7. Driver advances each stage and selects a hospital.
8. Driver completes the trip; an invoice is generated.
9. Reporter selects cash or configured SSLCommerz online payment.
10. For cash, driver confirms receipt; for online, verify the sandbox callback.
11. Confirm Provider finance and Admin finance/ledger update exactly once.

See `docs/TEST_PLAN.md` for a detailed checklist.

## Known production-hardening work

This is a demonstrable MVP, not a production launch approval. Before a public launch, complete at least:

- Independent security review, penetration testing, rate-limit review and session/CSRF review.
- Privacy policy, consent, data-retention policy and sensitive location-data access review.
- Provider and driver identity, licence, vehicle and insurance verification.
- Written hospital partnerships and a verified receiving-hospital workflow.
- Real road-routing service SLA, map attribution and usage-limit planning.
- Mobile background GPS and reliable push notifications; browser GPS requires a foreground tab and permission.
- Reconciliation and refund workflows, gateway dispute handling, bank settlement integrations and financial audit review.
- Load testing, backups, observability, incident response, deployment secrets and multi-instance Socket.IO adapter.
- Regulatory/legal review for emergency transport and payment operations in Bangladesh.

For immediate emergencies, call **999**.
