# FieldForce DA acceptance checklist
Do not onboard real employee data until production gates are complete.

## Developer APK
The app file is not in this repository. Build it first on Windows with JDK 17 and Android SDK 36: set JAVA_HOME, then run `Build Android Debug.ps1`. It is written to `dist/` and signed with a test key made on your computer.

Signed debug APK (separate debug app ID org.tutorda.fieldforce.debug), version code 9 (0.8.0), local test only. On a consenting test device with USB debugging enabled by its owner:
1. Run Start FieldForce Demo.cmd on Windows, confirm dashboard loads locally.
2. Use adb devices to confirm device connection. Install dist/FieldForce-0.8.0-local-test.apk using adb install -r after owner authorizes developer testing.
3. adb reverse tcp:8787 tcp:8787 (USB test bridge). Executive uses http://127.0.0.1:8787; no cleartext remote hosts accepted by app. Demo company demo, executive +919000000108, demo password FieldForceDemo!2026.
4. Start Work only after visible work-location consent, grant coarse/fine and notification permission. Confirm persistent notification and visible local active status, then watch dashboard.
5. Exercise permission denial, GPS unavailable, approximate location, offline queue, End Work while offline, end from notification, permission revocation, force stop, background service destruction, device restart, duty deadline, duplicate retries, battery management, app reinstall, account revocation. Confirm no location samples after locally ending and no silent restarts. GPS accuracy and missing intervals should be clear.
6. Check customer selection/navigation, check-in/out and order entry; GPS, visits, breaks, leads, expenses and catalogue orders can queue offline after shift start; delivery confirmation and expense review need a connection. GPS and work-event queues are encrypted with Android Keystore, bounded at 5000 points and 1000 events. If connection absent, reported last seen must age; verify queued points sync, end timestamp preserved.
7. Test manager + admin and denied access as executive, multiple tenants and teams. Verify replay/time filters and CSV output.
8. Android physical validation is outstanding until a device is connected and tests pass.

## Production acceptance
- Approved employer onboarding, verified work phone OTP, MFA admin. Tenant-scoped API and per-device enrollment/revocation, security reviews and data protection assessment for the target countries.
- Production encrypted PostgreSQL/PostGIS store, TLS, infrastructure monitoring, audit integrity, retention job, data subject access and deletion process, encrypted disaster recovery and migration tests, load test using synthetic coordinates.
- Restricted Google Maps key and quotas; real street map unavailable with no key; use schematic only for demo.
- Delivery, inventory and route optimization require expanded workflow; offline order/visit event sync is implemented; breaks are supported (no GPS during a break); real-time push at commercial scale remains planned. Reports aggregate same-day shifts.
- Play monitoring declaration, privacy notice, Data Safety, prominent disclosures, actual-device foreground service tests and privacy verification before signing release/AAB. Debug APK must not be marketed or sold.
