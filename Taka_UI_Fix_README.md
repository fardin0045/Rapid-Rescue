# RapidRescue — Taka display & Driver completion popup fix

This is a **frontend-only** patch prepared against the latest available `RapidRescue_Payment_UI_Refreshed_Source.zip` snapshot.

## What's changed

- `client/src/utils/money.js` (new): `formatTaka(minorUnits)` consistently displays **Bangladeshi taka**, e.g., `35000` → `৳350`, `35050` → `৳350.50`. It keeps the old `formatPaisa` function name as an alias for existing imports.
- `client/src/components/dashboard/FareEstimate.jsx`: uses the new display formatter, retaining the old named export for backward compatibility.
- `client/src/features/driver/components/TripPaymentDialog.jsx`: new spacious, responsive two-step modal; accessible toggle controls; better patient handover and cash confirmation; **never** lets a driver claim an online payment succeeded.
- `client/src/features/payments/components/InvoicePaymentCard.jsx`: consistently uses the display formatter; existing payment endpoints retained.
- `client/src/features/admin/pages/AdminDashboard.jsx`: clearer explanation of currency units in the pricing editor; pricing logic unchanged.

## IMPORTANT — Do not replace `Paisa` everywhere

All existing server and database fields such as `finalTotalPaisa`, `amountPaisa`, `baseFarePaisa`, and `perKmPaisa` are intentional: they hold **integer minor units**, where 100 paisa equals 1 taka. Renaming them would break serializers, frontend/backend contracts, and historical invoices. All prices shown to people appear in taka (৳).

## Installation

1. Back up your `C:\projects\Rapid-Rescue` directory or commit your local changes.
2. Extract this ZIP at the repository root and merge `client/src/...` paths with your local project. Review diffs if you've edited those files since your last ZIP.
3. Keep `server/`, `.env`, MongoDB Atlas records, and payment gateway configuration unchanged.
4. Run from your project root:

   ```powershell
   npm run build
   npm run dev
   ```

5. Reload the Driver trip screen (hard-refresh with Ctrl+Shift+R). Complete a new trip, check the patient handover confirmation, and examine the payment method cards.
6. Verify `৳350`, not `৳35,000`, is shown when `finalTotalPaisa` is `35000`.

## Status / important constraints

Static JavaScript/JSX parsing and relative-import checks passed for the source copy, and ten existing backend unit tests passed. Live browser layout and backend/payment gateway workflows were not tested in this environment. The Vite build was not completed because npm dependency installation timed out.

The driver can confirm only **cash actually received**; the patient's online payment must be verified server-side by SSLCommerz Sandbox or the live gateway.
