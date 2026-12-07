> **Important for the updated Taka-only source:** This historical UI design note predates the monetary-field refactor. Follow `README_TAKA_MIGRATION.md` for current database and API migration instructions. Do not apply older frontend-only payment patches on top of the new source.

# RapidRescue — Payment UI refresh (5 December 2026)

This UI update was made against the user's latest uploaded `Rapid-Rescue-main(1).zip`, with the previously supplied `RapidRescue_Driver_Completion_Payment_Sandbox_Patch.zip` applied first. Backend payment APIs remain unchanged.

## Updated frontend files

- `client/src/features/driver/components/TripPaymentDialog.jsx` — responsive two-step completion/payment dialog, readable payment options and properly sized checkbox/radio controls.
- `client/src/features/driver/pages/Driver.jsx` — passes the latest completed trip to the console.
- `client/src/features/driver/pages/DriverConsole.jsx` — shows a latest completed-trip summary and payment status.
- `client/src/features/driver/pages/DriverHistory.jsx` — responsive trip list, payment filter, clearer fare/status/action labels.
- `client/src/features/payments/components/InvoicePaymentCard.jsx` — redesigned final invoice, payment methods, gateway status, paid/cash/online/needs-review states.
- `client/src/features/reporter/pages/Incident.jsx` — completed-trip map can be opened on demand; ongoing trips keep live tracking visible.

## Install

1. Back up the existing RapidRescue project.
2. Extract `RapidRescue_Payment_UI_Refresh_Patch.zip` and merge its `client` folder into your project root, replacing matching files. **Do not replace `server` or `.env`.**
3. Restart your dev server: `npm run dev`.
4. Hard-refresh your browser (`Ctrl+Shift+R`).

## Verify manually

- Driver, active trip: Complete trip -> two-step dialog -> handover checkbox aligned left.
- After completing: Confirm cash only after real cash receipt, or leave payment pending.
- Driver, history: filters and payment statuses; review a completed unpaid invoice.
- Reporter, completed trip: final invoice card, cash/online option, and collapsible completed journey map.
- Reporter, active trip: live map still visible.
- Mobile/responsive view: dialog scrolls internally, payment options stack, no overflowing radios/checkboxes.

## Verification

- TypeScript transpile/parse checks for 60 frontend JS/JSX modules passed.
- All relative frontend imports resolved.
- Existing 10 Node backend unit tests passed.
- Full Vite browser build and live Atlas/gateway integration were not run in this environment.

## Important financial behaviors

- Only the driver may confirm **physical cash collection**; the existing backend still verifies the amount.
- SSLCommerz must verify online payment. The driver cannot manually mark it paid.
- If the final invoice shows **Needs review**, the backend did not issue a payable invoice, commonly because no accepted platform fare quote was available. This is a backend/data condition, not a visual styling issue. The UI intentionally does not invent a fare or allow collection before Admin resolves it.
- Real-money deployment requires gateway credentials, HTTPS callbacks and end-to-end verification.
