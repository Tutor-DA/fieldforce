> **Note, 1 January 2027:** this is the development record from before the project (now FieldForce DA) became open source. Files named under `dist/` and `docs/qa/` are not in this repository.

# FieldForce V0.1 integrated pilot — QA results (30 December 2026)
## Verified
- Seven Node integration test suites pass. They cover numeric route/distance gaps, role and tenant isolation, employee consent, device-bound work shifts, location event deduplication and no-after-end, offline visit/order event replay, assigned visit planning, catalogue pricing, lead pipeline, expense review, targets, inventory allocation, delivery confirmation, payment record caps, daily reports, bulk import rollback and seat limits. Optional SMS Verify adapter tested with mock provider only: no actual SMS sent.
- Actual isolated headless Chrome desktop and mobile UI test passed: synthetic company sign-in, 10 executive records, schematic GPS map, recorded replay slider and accuracy, assign visit, date-range performance report. Screenshots in docs/qa. No browser profile or live employee information was used.
- Local SQLite file load smoke: 100 synthetic executives, 400 HTTP GPS requests in 4 rounds, 25-way concurrency, 3.18 seconds, 125.9 requests/second, p95 731.6ms on developer PC. All 400 stored and team summaries complete. This is a single-host synthetic smoke check, not production performance certification.
- Java compile / Android SDK resource link / D8 packaging / zipalign / development signing and apksigner validation pass. APK: org.tutorda.fieldforce.debug, 0.1.0-pilot, version code 1, Android 8+ (API 26), target API 35, separate development certificate. APK is debug only and compiled without Expo cloud credits. No production signing key copied. Standard Gradle build attempted with existing Gradle cache, but cached Android Gradle plugin marker unavailable offline; direct SDK reproducible script succeeded.
- Isolated Android 36 AVD started in read-only mode. Boot animation did not complete; package manager refused install as still booting. No real phone was connected. Native installation, actual foreground location/background behavior, runtime permission UI, battery, screen lock, and real GPS accuracy remain unverified. Do not call the app production ready or sell it before device acceptance. Test AVD and synthetic backend were stopped.
- Google Maps SDK code path configured for restricted key; no key supplied or charged, so tested map is explicitly labeled coordinate schematic, not street map. Actual Google map rendering, route engine and network deployment require credentials/configuration and testing.
 
## Ready to review now
Start FieldForce Demo.cmd on Windows; log in with synthetic manager credentials listed in README.md. Observe 10 demo executive records, select an individual and replay route, review activity, assign a visit, enter products, stock, orders, leads, delivery and expense reviews. Bulk imported worker invite codes remain private and are not automatically sent. 
Debug Android APK in dist must communicate with local synthetic backend via authorized developer bridge; it is not a standalone cloud service. Instructions and limitations are in docs/DEVICE-TEST-PLAN.md.
 
## Release gates
Production HTTPS server setup, verified enterprise/customer onboarding, SMS provider keys and delivery testing, restricted Maps key/budget, real-device end-to-end tests, secure database storage and recovery, legal/privacy review, production load/security review, Google Play monitoring declaration and release signing. PostgreSQL/PostGIS migration design is included but not operational yet; local pilot runs single-node SQLite. 

## 0.2 fleet map upgrade (30 Dec 2026)
- The demo now uses real OpenStreetMap streets from OpenFreeMap via a locally vendored, pinned MapLibre GL JS 5.24.2 renderer. Public tile requests do not contain employee names or raw GPS records; the viewport's tile requests and IP may be visible to the provider. The free public service has no SLA; commercial use permitted by provider terms, proper attribution required. Source: https://openfreemap.org/ and https://openfreemap.org/tos/. For commercial deployments prefer vetted self-hosted tiles or a contracted tile provider and a privacy review. Default non-demo mode stays schematic until its operator intentionally enables a map provider, e.g. FF_MAP_PROVIDER=openfree.
- Executive selects van, car, motorcycle, bicycle, walking, or truck when starting work. Type is explicitly selected, not inferred from GPS speed. Existing unidentified work shifts display unknown; only synthetic demo records receive seeded sample types. Bearings use reliable recent GPS samples, ignoring noisy/static or improbable jumps. Manager vehicle markers animate to new recorded positions, route replay is distinct. For a vehicle change in this version, end the work shift and start a new one with the new travel mode.
- Actual OpenFreeMap street rendering, van/motorcycle markers and dashboard playback were verified on a synthetic headless browser. Nine API tests pass, including vehicle and bearing scope. Debug APK version code 2, 0.2.0-fleet-map, compiled and signed. Native on-phone location remains pending.
- Restart Start FieldForce Demo.cmd and refresh browser after upgrading source. Internet access required for public street tiles. If unavailable, switch to schematic. No Google API key needed for FreeMap. Actual GPS and order data remain local/offline queue capable.


## 0.3 global profile update (30 December)
11 automated API/algorithm tests pass, including role-based My Profile, admin profile editing, immutable authentication identity, cross-tenant access denial, duplicate employee codes, historical-work transfer protection, currency and timezone settings, and local midnight ranges for US DST, Oman and India. Browser smoke passed through own profile edit, administrator employee edit, international country settings with 240+ dropdown entries, real map/replay, plan assignment and performance report. Updated Android local-test version code 3 compiled, signed, and verified; physical tracking still unverified. No Etsy publication or actual employee data.

## v0.4 shop sales (30 December 2026)
- 13/13 regression tests passed, including mapped CSV import rollback, role scopes, exact 12-stop route, fixed appointment order, road matrix validation, price-change rejection, two concurrent executives competing for the same last two units (one accepted, one rejected), multi-line order rollback/replay, cancellation/restock and dispatch reservation handling, automatic visit completion and company-local actual timeline.
- Browser: authenticated in a fresh headless profile and synthetic in-memory server; mapped four demo shops, placed a stock-backed purchase order, saved a dated ordered route with numbered markers on real Coimbatore basemap, viewed visit/order timeline and stock (120 physical / 20 reserved / 100 available). Old planner/report/replay passed too. Screenshots under docs/qa.
- Android SDK build and v2/v3 signature verified: dist/FieldForce-0.4.0-local-test.apk, version code 4. Physical-device test and real HTTPS deployment remain pending.
- Straight-line default; optional loopback-only local OSRM driving matrix adapter not connected to real geographic routing service in QA. no traffic/live road time guarantee.
## v0.5 distribution / retailer / prepaid offer — 30 Dec 2026
14/14 automated tests passed, including supplier partial receipt, warehouse/van transfers, shop-only account activation, shared inventory, preorder double-submit protection, discount snapshot, advance payment verification and expiry, route classification and reassignment, actual delivery, invoice settlement without duplicate payment, return/credit/refund, cash reconciliation and role scopes. Fresh headless Chrome: actual retailer cart, 5% synthetic advance offer, payment reference submission, manager approval, location stock balances and fully paid invoice; screenshots in docs/qa. Rebuilt Android local debug APK v5, v2/v3 signature verified, native portal roles and preorder delivery strings verified in dex. Physical phone, HTTPS deployment, actual payment processor, road service, tax compliance and security/load checks remain pending. Fixed browser test login-handler readiness wait before final successful run.

## v0.6 field fixes - 30 Dec 2026
19/19 automated tests passed (5 new, in tests/field-reliability.test.mjs).
- Phone clock: the Android app now follows the server clock during a shift. The server accepts End Work and visit times from a wrong clock (kept inside the shift). GPS samples with an impossible time are acknowledged but not stored, so they cannot block the queue.
- Check-in location: each check-in is compared with recorded GPS. More than 300 m from the shop (after GPS accuracy) shows a warning to the manager in the team list, shift details, timeline and CSV. It never blocks the visit. No usable GPS shows "No GPS to check".
- Sign-in: an executive's session is renewed while a shift is open, so it cannot run out during work. Without an open shift it still ends after 24 hours.
- Shop portal: forms use one column on phones; no sideways scroll at 360 px.
- dist/FieldForce-0.6.0-local-test.apk, version code 6, built and signed with the same debug key. NOT tested on a phone or emulator: the new clock code, GPS and battery use still need a real device.
- The project is now in a local Git repository. Version 0.5 is the first commit.

## v0.7 complete local product - 30 Dec 2026
29/29 automated tests passed (10 new, in tests/account-privacy.test.mjs), plus the three browser tests. Manager pages checked at 360 px: no page is wider than the phone (they were 936 px wide before).
Tested on an Android 16 emulator, the first time this app has run on Android:
- Sign in, permissions, start work, check-in 16 m from the shop, end work in the app and from the notification.
- Break: tracking service stopped, no position recorded although the location changed, manager saw "On break", tracking started again after the break.
- No connection to the server: an expense of 250.50 and End Work were kept on the phone and arrived later with the right times.
- App update during a shift: the app says tracking was interrupted and offers Resume.
- Standing still, screen off: a position every 30 seconds. Version 0.6 stopped recording when the person did not move, so somebody inside a shop looked "Stale" and stops were missed. Fixed.
- Load test: 100 synthetic people, 400 GPS requests in 1.64 s, slowest 5% took 227 ms or more (this PC only).
- Not tested: a real phone, real GPS accuracy, battery use, phone makers' power saving, a shift of several hours, a public server.
- dist/FieldForce-0.7.0-local-test.apk: version code 7, targets Android 16 (API 36), debug key.
- dist/FieldForce-0.7.0-play-UNSIGNED.aab: release build made with Android Gradle plugin 8.8.2, offline. Unsigned, never installed; Google Play needs the owner's signing key.

## v0.7.1 - 31 Dec 2026
30/30 automated tests passed (1 new). On the Android 16 emulator, the functions not tried in 0.7:
- Password reset: activation with a short code typed in small letters without dashes; sign-in with the new password.
- Lead saved while the server was off: kept on the phone, survived an app update, arrived exactly once after reconnecting.
- Change password: the new one works, the old one is refused.
- Fixed: activation codes had 43 characters and were not limited to a number of tries; the "waiting" counter stayed at 0 although a lead was waiting; Team administration was 6 px too wide at 360 px (all six manager pages now measure 360 px).
- Not built: a 0.7.1 Google Play file. The unsigned 0.7.0 file in dist is out of date.
- Still not tested: a real phone, real GPS accuracy, battery use, a shift of several hours, a public server.

## v0.8.0 - 31 Dec 2026

- 30 of 30 automatic tests and the three browser tests pass.
- Android 16 emulator, invented data: sign-in, start work, check-in, order, expense, delivery, break, check-out, visit done, end work, sign-out, activation with a short code. No app crash. Also looked at with a 360 dp screen and 1.5 times text size.
- Website: all six manager pages and all ten sales sections measure 360 px at 360 px width.
- Not tested: a real phone, real GPS accuracy, battery, a full working day, Android versions before 16. The offline test and the load test were not repeated.
- Not built: a Google Play file. The unsigned 0.7.0 file in dist is out of date.
