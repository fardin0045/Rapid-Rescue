# RapidRescue – Driver Trip Completion & SSLCommerz Sandbox Demonstration

## What this update adds

The driver clicks **Complete trip** and is asked to confirm arrival / patient handover. The backend then generates the existing final invoice. A second panel displays the **final invoice amount** and offers three clear actions:

1. **Cash received** – Driver confirms they physically collected the exact final fare. The backend verifies ownership, trip completion and invoice amount, records a cash payment and the 10% commission ledger entry. A double click/retry doesn't create a second collection.
2. **Online / bKash / cards** – The driver does NOT confirm payment. The Reporter pays using their completed-trip invoice via SSLCommerz Checkout. The backend marks it paid only after gateway transaction validation.
3. **Payment not received** – The invoice remains unpaid. The driver can use **Trip History → Review payment** later to record cash once it is received.

Cash collection and online payment cannot both be recorded for the same invoice. When an online payment is pending confirmation, driver cash confirmation is blocked to avoid double collection.

This is a test/supervisor demonstration. Avoid taking real money until your application, payment procedures and emergency-service partnerships have been professionally verified.

## Cash demonstration (does not require SSLCommerz)

1. Log in to two separate browser profiles: Reporter and Driver.
2. In Admin, approve Provider and Driver; assign a Ready ambulance.
3. Driver allows accurate GPS, goes Online. Reporter makes an SOS nearby.
4. Driver accepts and progresses through Start journey → Mark arrived → choose hospital → Start hospital transport.
5. At the destination, Driver clicks **Complete trip**. A dialog opens.
6. Tick the patient handover confirmation; click **Complete trip & review final invoice**.
7. Read the generated **final fare** in the dialog. Choose **Cash received**, tick the physical-receipt acknowledgement, and confirm. Only do this for a demonstration where collection is intentionally simulated with test data.
8. Reporter sees **PAID**. Provider/Admin financial ledger shows gross, 10% commission and net 90% provider share.
9. Repeat an attempted submission / refresh: the same invoice must not produce another payment record or ledger entry.

If the driver did not receive cash, choose **Payment not received** instead. The Reporter can select cash later, or the Driver may collect/confirm it from Trip History.

## SSLCommerz Sandbox demonstration (no real money)

1. Register for your own **SSLCommerz Sandbox store** at: https://developer.sslcommerz.com/registration/
2. Keep the default `SSLCOMMERZ_IS_LIVE=false`. Set these in **root `.env`** (do not share the store password):

   ```env
   SSLCOMMERZ_STORE_ID=YOUR_SANDBOX_STORE_ID
   SSLCOMMERZ_STORE_PASSWORD=YOUR_SANDBOX_STORE_PASSWORD
   SSLCOMMERZ_IS_LIVE=false
   PUBLIC_API_URL=https://your-public-https-tunnel.example
   ```

   Existing `CLIENT_ORIGIN=http://127.0.0.1:5173` and `MONGODB_URI` remain as configured.

3. Run the Express backend locally on port 4000 and make it accessible over a **public HTTPS tunnel** you control (e.g., a dev tunnel or ngrok). Point `PUBLIC_API_URL` at that tunnel's backend base URL, **without `/api` at the end**. The callback endpoints are `/api/payments/sslcommerz/{success,fail,cancel,ipn}`. Confirm that `<PUBLIC_API_URL>/api/health` is reachable from an external connection.
4. On the SSLCommerz Sandbox merchant portal enable IPN (HTTP listener) for `<PUBLIC_API_URL>/api/payments/sslcommerz/ipn` if required. The gateway must be able to call your backend, so `localhost` and `127.0.0.1` are not suitable callback URLs.
5. Complete a **new** SOS trip (use separate test data from the cash case). Driver chooses **Online / bKash / cards** in the payment dialog and closes it. This does not mark the payment as paid.
6. In the Reporter browser, open the completed trip invoice and choose **Online payment**. The page displays **SSLCommerz Sandbox — test payment** when correctly configured. Use a **sandbox test payment method** provided by SSLCommerz. Do not enter real banking credentials or real money into a test environment.
7. After checkout, the **backend** validates `tran_id`, amount, currency and gateway validation ID with SSLCommerz. Only then does the Reporter invoice show **PAID**.
8. Check Driver Trip History, Provider finances and Admin payment records after refresh.

The reporter's `Online payment` option shows why checkout is not available if gateway credentials or `PUBLIC_API_URL` are absent.

## Important separation of demo and real accounting

Sandbox payments are TEST transactions; they do **not** deposit funds into your bank or platform merchant account. For this supervisor demo, **use a separate MongoDB Atlas demonstration database** (for example `rapidrescue_demo`) so test ledger entries do not contaminate production financial reports. Don't publish the service as a real emergency system before security, payment, provider and hospital validation.

## Notes about user experience

- Trip completion is separate from payment; no emergency journey is blocked waiting for a gateway.
- Driver cannot mark bKash/Nagad/cards as PAID manually. All digital payments must go through verified gateway callbacks.
- Cash may be confirmed only by the assigned approved driver, for the final invoice amount, after the trip is completed. The driver must explicitly acknowledge physical receipt.
- If final fare is **NEEDS_REVIEW**, no cash may be confirmed until Admin issues an invoice.
- Existing completed trips with a final invoice can be reviewed from Driver → Trip History.

## Build and verify

```powershell
npm install
npm run build
npm run dev
```

Use Chrome/Edge DevTools Network and the backend terminal to inspect failures. Test cash, pending, online sandbox success/failure/cancel, an already paid invoice, and an online payment pending while a driver tries to confirm cash.

Official API documentation: https://developer.sslcommerz.com/doc/v4/
