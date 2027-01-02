# FieldForce DA

Formerly FieldForce. The public product name is now FieldForce DA; the GitHub repository address, Android application ID, launch commands and database formats remain unchanged. Existing authenticator entries may still display FieldForce; their issuer and codes are intentionally unchanged.

**Open source software for dealers, distributors and their field sales teams.**
Published by **TutorDA Private Limited** on **1 January 2027**. Licence: [Apache 2.0](LICENSE).

[![Tests](https://github.com/Tutor-DA/fieldforce/actions/workflows/tests.yml/badge.svg)](https://github.com/Tutor-DA/fieldforce/actions/workflows/tests.yml)

> **This is the first public draft (version 0.8.0).** The main features work and have automatic tests, but it has not been tested on a real phone or used by a real company. Please try it with the demo data, and do not use it for real staff or real customers yet. See [What is not ready](#what-is-not-ready).

FieldForce DA has been open source since 1 January 2027. Anyone may download it, use it, change it and share it. **We welcome developers, designers, testers, translators and people who run a dealership or distribution business.** See [Join the project](#join-the-project).

![Earlier FieldForce interface for Android field staff](docs/screenshots/app-1.jpg)

## Why we built it

A dealer or distributor buys from suppliers, keeps stock in a warehouse, loads vans, and sells to many small shops. Much of this is often run on phone calls, paper and spreadsheets. So simple questions are hard to answer: Who is visiting which shop? Is the item really in stock? Which shop still has to pay?

FieldForce DA puts the whole chain in one system, so that everyone works from the same stock, the same orders and the same accounts.

## How it works

```mermaid
flowchart LR
  S[Supplier] -->|purchase order, receipt| W[Warehouse]
  W -->|load| V[Van]
  P[Shop: orders on the portal] -->|pre-order| O[Order: stock reserved]
  E[Field executive: orders on the phone] -->|order at the shop| O
  W --> O
  V --> O
  O --> D[Delivery]
  D --> I[Invoice]
  I --> C[Payment, return or credit]
```

| Who | Uses | What they do |
|---|---|---|
| **Administrator** | Website | Company settings, staff, products, suppliers, purchase orders, warehouses |
| **Manager** | Website | Live map, daily routes, orders, deliveries, invoices, payments, reports |
| **Field executive** | Android app | Start and end work, visit shops, take orders, deliver, collect payments, claim expenses |
| **Shop (retailer)** | Website on a phone or computer | See stock, place orders ahead, see invoices and balance |

### One working day

1. The manager plans a route and assigns shops to each executive.
2. The executive taps **Start work** and chooses how they travel. Only then does location sharing begin.
3. At a shop they check in, take an order, and the stock is reserved at once, so that two people cannot sell the same item.
4. Shops can also order by themselves for a later date.
5. The manager dispatches the order, the executive confirms delivery, and an invoice is issued.
6. Payments and returns are recorded and checked. The day ends with a cash count and a report.

### Features

- **Live tracking during work only:** map, route replay, breaks, visit check-in, distance estimates
- **Sales:** shops, leads, visits, targets, product list, orders
- **Stock:** warehouses, vans, reservations, transfers, reorder levels, suppliers
- **Dealer operations:** orders from shops, optional discount for paying early, delivery routes, invoices, credits, refunds, cash handover
- **Optional bring-your-own AI:** administrators and managers connect OpenAI, Claude, Gemini, OpenRouter or an operator-configured compatible endpoint for previewed, permission-scoped aggregate reports and read-only workflow guidance. [Setup and limitations](docs/AI-ASSISTANT.md).
- **Works with weak internet:** the phone keeps entries and sends them later
- **Many companies on one server**, each kept separate; different countries, currencies and time zones
- **Security and privacy:** two-step sign-in, activity log, encrypted backups, download or erase a person's records

![Warehouse and van stock](docs/screenshots/distributor.png)

More pictures from the original interface (before the name change): [app](docs/screenshots/app-2.jpg), [daily route](docs/screenshots/route.png), [shop portal](docs/screenshots/shop-portal.png).

## Try it in two minutes

You need only [Node.js 24](https://nodejs.org) or later. There is nothing else to install.

```
git clone https://github.com/Tutor-DA/fieldforce.git
cd fieldforce
npm run demo
```

On Windows you can also double-click `Start FieldForce Demo.cmd`. Then open <http://127.0.0.1:8787>. The shop portal is at <http://127.0.0.1:8787/shop>.

| Demo role | Company | Phone |
|---|---|---|
| Administrator | `demo` | `+919000000000` |
| Manager | `demo` | `+919000000001` |
| Field executive | `demo` | `+919000000108` |

The demo password is `FieldForceDemo!2026`. All demo people, shops and places are invented. **Never put the demo on the internet**, because this password is public.

- **Android app:** see [the device test plan](docs/DEVICE-TEST-PLAN.md). You build the test app yourself; we do not publish a ready app yet.
- **Run the tests:** `npm test`

## How the project is organised

| Folder | What is inside |
|---|---|
| `server/` | The server and its rules. Node.js with built-in SQLite, no other packages |
| `dashboard/` | The manager website and the shop portal. Plain HTML, CSS and JavaScript |
| `android/` | The Android app for field executives. Plain Java |
| `tests/` | Automatic tests |
| `docs/` | Guides |

Read [ARCHITECTURE](docs/ARCHITECTURE.md) for the full structure, [the dealer and distributor guide](docs/DISTRIBUTOR-OPERATIONS-GUIDE.md) for the business rules, and [BLUEPRINT](BLUEPRINT.md) for the original design.

## What is not ready

- No test yet on a real phone, with real GPS, or over a full working day
- No independent security check
- Invoices are simple commercial invoices, **not** tax or GST e-invoices
- It records payments made elsewhere. It does not take online payments
- It runs on one server with SQLite. The PostgreSQL design is only a draft
- The screens are in English only

These are listed as work to do in the [ROADMAP](ROADMAP.md).

## Our promise on tracking people

FieldForce DA is for work only. The employee starts tracking, sees a notification the whole time, can take a break, and can stop. There is no hidden or remote tracking. **We will not accept changes that add secret tracking or remove these protections.** If you use FieldForce DA, you must tell your staff clearly and follow the law in your country.

## Join the project

Everyone is welcome, beginners too. You can help by:

- **Using it** and telling us what is confusing or broken
- **Sharing your experience** of running a dealership or distribution business
- **Testing** the Android app on your phone
- **Translating** it into your language
- **Writing** code, tests or guides

Start with [CONTRIBUTING](CONTRIBUTING.md), choose something from the [ROADMAP](ROADMAP.md), or say hello in [Discussions](https://github.com/Tutor-DA/fieldforce/discussions). People who help regularly will be invited to join the team as maintainers.

## Licence

Copyright 2027 TutorDA Private Limited. FieldForce DA is free under the [Apache License 2.0](LICENSE).

In short: you may use it for anything, including business, and you may change and sell it. Keep the licence and the [NOTICE](NOTICE) file, and say which files you changed. It comes without any warranty. The licence text is what counts; this is only a summary.

The licence does not give permission to use the TutorDA or FieldForce DA name or logo as your own. The map library and the font have their own licences, listed in [NOTICE](NOTICE).
