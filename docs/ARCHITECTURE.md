# Structure of FieldForce DA

```mermaid
flowchart TB
  A[Android app<br/>field executive] -->|HTTPS, JSON| S
  M[Website<br/>manager and administrator] --> S
  R[Shop portal<br/>retailer] --> S
  S[Server<br/>Node.js] --> DB[(SQLite<br/>one file)]
  M -. map pictures .-> T[Map provider]
  S -. optional .-> X[SMS codes, road distances]
```

There is one server and one database. The website, the shop portal and the app all use the same rules, so they always agree about stock and money.

## Server (`server/`)

| File | Job |
|---|---|
| `app.mjs` | Starts the server, checks sign-in, sends each request to the right place |
| `db.mjs`, `schema.sql`, `operations.sql` | Database, passwords, demo data |
| `shifts.mjs`, `work-events.mjs` | Work shifts, and entries sent late by a phone |
| `fleet.mjs`, `metrics.mjs` | Vehicles, direction, distance, stops |
| `operations.mjs` | Products, leads, visits, targets, expenses, reports |
| `field-sales.mjs` | Shops, daily routes, orders taken at a shop |
| `distributor.mjs` | Suppliers, warehouses, shop orders, invoices, payments, returns |
| `stock-core.mjs` | Stock rules shared by all kinds of order |
| `profiles.mjs`, `international.mjs` | Staff profiles; country, currency and time zone |
| `account.mjs`, `otp.mjs` | Passwords, two-step sign-in, activity log, optional SMS |
| `provision.mjs`, `license.mjs`, `reset-admin.mjs`, `backup.mjs` | Commands for the person who runs the server |

`license.mjs` only sets how many staff a company may have on your server. It is not a paid licence.

## Website (`dashboard/`)

`index.html` is the manager website and `retail.html` the shop portal. `style.css` and `shell.js` give the common look; the `*-ui.js` files are the separate pages.

## Android app (`android/`)

| File | Job |
|---|---|
| `MainActivity.java` | The screens |
| `TrackingService.java` | Records location during a shift, with a visible notification |
| `WorkState.java` | The shift, and entries waiting to be sent |
| `Vault.java` | Encrypted storage on the phone |
| `Api.java` | Talks to the server |
| `Ui.java`, `Sheet.java` | Colours, buttons and pop-up forms |

## Important ideas

- **Company and role:** the server takes the company and the role from the sign-in, never from what the browser sends.
- **Stock:** available = in hand minus reserved. An order reserves stock in one step, or fails completely.
- **Order life:** reserved, dispatched, delivered, invoiced, paid. Returns and refunds are added as new records; old ones are not changed.
- **Weak internet:** each entry made on the phone has its own number. Sending it twice does not create it twice.
- **Location:** accepted only inside a shift and outside breaks. Exact positions are deleted after 30 days unless the company changes this.
- **Time and money:** times are stored in UTC and shown in the company's time zone. Money is stored in minor units.

## Settings

| Name | Meaning |
|---|---|
| `FF_PORT`, `FF_DB` | Port (8787) and database file |
| `FF_MAP_PROVIDER`, `FF_MAPS_KEY` | Street maps |
| `FF_LOCAL_OSRM` | Optional road distances from your own OSRM |
| `FF_OTP_ENABLED` | Optional SMS codes, needs your own provider |
| `FF_TRUST_PROXY`, `FF_BACKUP_KEY` | For a real server, see [DEPLOYMENT](DEPLOYMENT.md) |
