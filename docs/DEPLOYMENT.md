# Commercial deployment checklist (repository configuration, not deployed)
The test build is deliberately local-only. For a controlled staging deployment, run the Node service as a restricted OS account on a dedicated server, bind to 127.0.0.1:8787, and configure HTTPS reverse proxy. Do not point a publicly installed APK at localhost. Do not use the demo launch script on a remote host. Use a verified company admin provisioning process.
 
## Example Ubuntu service
- Install Node 24 with official vendor tooling. Put server, dashboard and package files in /opt/fieldforce (read-only to service user).
- /var/lib/fieldforce is separately protected, encrypted at rest, service-user readable/writable only. Apply disk encryption and secure backup storage; never use unencrypted cloud snapshots or export credentials.
- Create service user fieldforce with no interactive login. Set FF_DB=/var/lib/fieldforce/fieldforce.db; FF_PORT=8787. Provide restricted Maps JavaScript key via FF_MAPS_KEY only if actual Maps use is authorized. Enable FF_OTP_ENABLED=1 only with actual Verify service and API key/secret stored in an access-restricted secret store or environment file. See https://www.twilio.com/docs/verify/api and https://developers.google.com/maps/documentation/javascript/usage-and-billing. No production secrets in the repo.
- For TLS use your existing HTTPS reverse proxy or the example nginx configuration. Route only the dedicated FieldForce DA domain, no path overlap with other services. Use valid certificate, secure headers, request size/time limits, rate limits and access logs that avoid location coordinates or bearer tokens. Require an API-side tenant/company check for each request; clients cannot supply arbitrary tenant IDs.
- The pilot DB is SQLite WAL, single-process/single-server. Run 100-worker synthetic load test, validate encrypted backups and recovery, configure monitoring. For horizontal scaling, migrate via the PostgreSQL/PostGIS design, add distributed rate-limiting, workers and push notifications before raising seat count. 
- Retention/consent and employee rights: review local employment and privacy law before onboarding, configure data retention, access controls, data subject export and deletion process, contract and privacy terms. Keep raw GPS retention short, employee notices explicit, never enable remote start. 
- Physical Android QA on actual devices is mandatory: screen lock, power saver, poor GPS, permissions, force-stop, network loss/reconnection, work start/end and OTA upgrade. Do not publish debug APK. Create new Play signing identity for org.tutorda.fieldforce, verify latest target SDK and monitoring flag, data safety/review requirements, production build. The debug APK can connect only HTTPS or local debug bridge.
 
## Release management
V0.1 integrated pilot → private staging with authorized dummy accounts and real device testing → pilot tenant with approved privacy/policies → controlled commercial release. No claiming "bug free" or verified live GPS coverage until acceptance tests.

## Version 0.7 server settings
Put these in /etc/fieldforce/fieldforce.env (readable only by root and the service):
- FF_TRUST_PROXY=1 only behind the nginx example, which sets X-Real-IP. Otherwise sign-in limits would treat all visitors as one address. Never set it when the port is open to the internet.
- FF_BACKUP_KEY: a secret of at least 20 characters. Keep a copy away from the server; without it a backup cannot be opened.

Daily backup (cron, as the fieldforce user, with the same environment file loaded): node /opt/fieldforce/server/backup.mjs /var/lib/fieldforce/backups. It keeps the newest 14 files. Copy them to another machine.
Restore test: node server/backup.mjs --restore backup-file new.db. It never overwrites a file. Stop the service, point FF_DB at the restored file, start again.
Lost administrator password or authenticator phone: node server/reset-admin.mjs company-code +countryphone on the server.
Turn on two-step sign-in for every manager and administrator (My profile). GET /health shows the version and "live" or "synthetic-demo".
Exact GPS is deleted after the number of days set in Team administration (default 30). Distances, visits and orders stay. Backups keep deleted data until they are rotated out.
