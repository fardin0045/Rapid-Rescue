> **Financial compatibility:** For the current Taka-only refactor, follow `README_TAKA_MIGRATION.md` before deploying. This hospital-UI guide does not replace the required monetary database migration.

# RapidRescue — Optional Hospital Before SOS + Compact Driver Header + Responsive Payment Popup

## Based on
The previously generated `RapidRescue_Taka_Payment_Modal_UI_Updated_Source.zip` version (which included the earlier uploaded project, completed MVP, admin navigation fix, payment flow, UI refresh and Taka display patch). This is **not** a live clone of any GitHub changes after that snapshot. Always compare changed files with local edits before overwriting.

## New journey flow
1. Reporter opens `/reporter`, chooses the incident location (device GPS or map pin).
2. Nearby listed hospitals are retrieved via `GET /api/emergencies/nearby-hospitals?lat=...&lng=...`.
3. Reporter may choose one listed hospital, or leave **No preference**. Selecting a hospital previews the road route from the pickup point to that hospital via `GET /api/emergencies/hospital-route-preview?lat=...&lng=...&hospitalId=...` (if routing unavailable, only the destination pin remains). The patient is still picked up FIRST.
4. SOS POST sends an optional `preferredHospitalId` with the original emergency payload.
5. Backend checks that the ID corresponds to a real directory hospital within 80 km. Invalid/out-of-range/unavailable entries are ignored; SOS still proceeds. Hospital details are snapshotted from Atlas, not trusted from browser form.
6. Dispatch offers estimate fares to this preferred hospital when possible. If no preference, the existing nearest-hospital **estimate-only** approach stays unchanged.
7. On acceptance, the preferred hospital is copied to `Assignment.destinationHospital` and `Assignment.selectedHospitalId` as a preference. Driver sees the destination, may change it when necessary, and still must contact the hospital to verify that it can accept the patient.
8. Navigation follows **Ambulance -> Patient** during `ASSIGNED`, `EN_ROUTE`, and `ARRIVED`. It switches to **Ambulance -> Hospital** only after the driver starts `TRANSPORTING`.
9. Trip completion, final invoice, 10% platform commission, payments, and admin workflows are untouched.

## Dashboard and UI adjustments
- Driver "Your ambulance" full-width row removed; ambulance ID, current availability/trip status, recent GPS time, Go Online/Offline and Refresh are displayed in a compact responsive workspace header.
- Driver's hospital picker collapses to a clean selected-state summary when a Reporter preselects a hospital. Driver may change it.
- The existing trip-completion/payment dialog now uses React `createPortal(..., document.body)` so it is centered across the viewport rather than clipped/shifted by the workspace/sidebar transforms. It remains a mobile bottom sheet, with safe-area padding and internal scrolling.
- Reporter selection is visually distinct and optional; route preview and selected destination pins appear on the map.

## Install
1. Backup/commit `C:\projects\Rapid-Rescue`.
2. Unzip `RapidRescue_Hospital_First_UI_Fix_Patch.zip` and **merge** its `client` and `server` folders over your project, reviewing diffs first. Keep your `.env` unchanged. Do not copy over your `.env`, `node_modules`, or MongoDB data.
3. From the project root run:
   ```powershell
   npm install
   npm run seed:hospitals -w server   # only if directory collection is empty
   npm run build
   npm run dev
   ```
4. Use fresh Reporter + Driver browser sessions and create a **new** emergency. Old requests cannot retroactively gain a Reporter-selected hospital.

## Verification checklist
- [ ] Reporter can get GPS and sees 8 nearest listed hospitals (or a useful empty/error state).
- [ ] Reporter can select a hospital, see destination marker and road preview, or clear preference.
- [ ] Reporter can send SOS with **no hospital selection**.
- [ ] Driver receives the correct hospital in the offer, then after accepting, sees it already saved.
- [ ] Route goes to pickup first. Upon marking `ARRIVED`, route still points to the patient. After pressing `Start hospital transport`, route switches to hospital.
- [ ] Driver can change the hospital when it cannot accept the patient, without being able to skip the required trip stages.
- [ ] The compact Driver header works with no assigned ambulance, offline, available, and busy states.
- [ ] The handover/payment popup stays centered on desktop, and is scrollable on 320–430px mobile, without overlap/cropping.
- [ ] Complete trip and confirm cash/SSLCommerz test flow as in the prior MVP.

## Automated checks completed in the authoring environment
- 130 JS/JSX files parsed successfully (TypeScript parser); 275 relative imports resolved.
- 13/13 Node unit tests passed, including 3 new hospital-preference/route-phase checks.
- Backend JS syntax (`node --check`) passed.
- Full Vite build **not verified**: `npm ci --offline` could not download `@vitejs/plugin-react@6.1.2` from the offline cache. Run the build on your machine.

## Safety / constraints
- The directory is not a verified list of available emergency beds. The chosen hospital is a preference, not a confirmed booking. Provider/driver must independently confirm acceptance and suitability.
- Public OSRM routing may fail; routing and ETAs are best-effort and must never block SOS.
- GPS requires browser permission and a live active session.
- Existing MongoDB documents remain valid; no destructive schema migration or database reset is required.
