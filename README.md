# RapidRescue — Step 6E: Nearby Driver Dispatch

This is a **patch for the latest refactored project**, **after** the Provider/Driver dashboard update and the Original Dashboard Layout Fix. It does **not** contain a complete stand-alone project. Its source files preserve the original workspace layout.

## Installation on Windows

1. Make a backup/copy of your current `RapidRescue` folder.
2. Extract this ZIP. Copy the `client/` and `server/` folders into **the root of your current RapidRescue project** and approve replacement of matching files. They will merge into existing folders.
3. **Do not replace** `.env`, `node_modules`, or your landing-page files/assets. None are supplied in this patch.
4. In `C:\projects\RapidRescue` (or your actual project root), run:
   ```powershell
   npm install
   npm run dev
   ```
   If you use separate terminals:
   ```powershell
   npm run dev -w server
   npm run dev -w client
   ```
5. Ensure the backend reports a successful MongoDB Atlas connection. Vite's `/socket.io` proxy is already configured in the refactored project. Both browser tabs should use `http://127.0.0.1:5173`, not a mixture of localhost and 127.0.0.1.

## What was added

- **Matching:** automatic MongoDB geospatial search for up to four nearby drivers; each must be approved, online, with fresh GPS (90s), location accuracy ≤200m, approved provider, ready ambulance, and no active assignment.
- **Offers:** persistent `dispatchoffers` with 30-second default expiry. Existing request records enter `SEARCHING` when no driver is available. The background worker checks every 8 seconds and also wakes when SOS is created or a driver goes online.
- **Accept/decline:** existing Driver API now accepts any valid offer in a broadcast round. The first successful acceptance is recorded atomically via an Atlas transaction; other pending offers are revoked.
- **Trip status:** Driver advances `ASSIGNED → EN_ROUTE → ARRIVED → TRANSPORTING → COMPLETED`. Reporter receives status events.
- **Real-time updates:** Socket.IO over the authenticated HttpOnly user session. Polling still works during socket/network interruptions. Driver's actual foreground browser GPS updates the assigned Reporter's map.
- **Cancellation:** Reporter may cancel only before the request has been assigned; pending offers are revoked and drivers notified.
- **Timeout:** a request without an assignment becomes `UNFULFILLED` after 15 minutes.

No new npm packages or database models are needed; both Socket.IO packages and all models already exist in the refactored project. All MongoDB Atlas records remain in the existing database.

## Verify with two accounts/tabs

1. Log into **Provider**, verify the ambulance `serviceStatus` is `ready` and the Driver's `approval` is `approved` (as previously set in Atlas).
2. Log into **Driver** on a separate browser/profile. Keep the tab visible, allow accurate location, and click **Go online**. Vehicle must be Ready and GPS fresh; the dashboard shows `Available`.
3. Log into **Reporter** in another separate browser/profile (separate cookies). Click **SOS**, with an incident map pin within 60 km of the driver's current GPS location.
4. Wait a few seconds; Reporter should show **Driver notified**; Driver should display an **Incoming emergency request** card (up to the offer expiry).
5. Click **Accept request** on Driver. Reporter should see **Driver assigned** plus the vehicle code and the driver's **last real GPS position**. Move the driver's device safely to observe location updates. Do not drive while operating the dashboard.
6. On Driver, test **Start journey → Arrived → Hospital transport → Complete trip**; Reporter should see the status/timeline. Driver returns offline at completion.

**Important:** For an existing SOS more than 15 minutes old, the worker may mark it `UNFULFILLED`. Use a **new** SOS to test. If there are multiple online drivers, up to four can receive it; only one can accept.

## Expected Atlas collections

`emergencies`, `dispatchoffers`, `assignments`, `incidentevents`, `drivers`.

## Scope and limits

- Works against the existing **MongoDB Atlas replica set**, since first-acceptance uses transactions.
- Real-time updates run with **one local backend instance**. Multi-instance deployment needs a shared Socket.IO adapter and distributed dispatch coordination.
- The distance on the Driver offer is **straight-line approximate distance**, **not** a road ETA. The map shows driver GPS and a **dashed straight-line guide**, not turn-by-turn directions or a calculated arrival time.
- Real road routing, nearest-hospital selection, mobile background GPS, real emergency-service partnerships, uptime/reliability hardening, and production deployment still remain. This platform must not be represented as an operational public emergency service before those requirements are satisfied. For real emergencies in Bangladesh, call **999**.
- JS/JSX parsing and relative import checks passed. Full Vite build and live Atlas/Socket.IO integration testing must be performed on your machine; those cannot be guaranteed from this environment.
