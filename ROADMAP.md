# FieldForce DA roadmap

This is the work we would like help with. There are no promised dates. To take something, open an [issue](https://github.com/Tutor-DA/fieldforce/issues) and say so.

## Ready to start
Each of these has its own page with a simple explanation, the place to begin in the code, and when it is finished.

| Task | Level |
|---|---|
| [A test bench for comparing route methods](https://github.com/Tutor-DA/fieldforce/issues/1) | Easy |
| [Test the Android app on a real phone](https://github.com/Tutor-DA/fieldforce/issues/9) | Easy, no coding |
| [Improve long routes with 2-opt](https://github.com/Tutor-DA/fieldforce/issues/2) | Easy to medium |
| [Make the first translation possible](https://github.com/Tutor-DA/fieldforce/issues/10) | Medium |
| [Choose the best warehouse or van for each order](https://github.com/Tutor-DA/fieldforce/issues/8) | Medium |
| [Suggest when and how much to reorder](https://github.com/Tutor-DA/fieldforce/issues/6) | Medium |
| [Forecast what each shop will need](https://github.com/Tutor-DA/fieldforce/issues/7) | Medium |
| [Shop opening hours and delivery times](https://github.com/Tutor-DA/fieldforce/issues/4) | Medium to hard |
| [A fair division of shops between sales staff](https://github.com/Tutor-DA/fieldforce/issues/5) | Medium to hard |
| [Plan routes for many vans together](https://github.com/Tutor-DA/fieldforce/issues/3) | Hard |

## More small tasks
- Try the demo on Mac or Linux and improve the setup steps
- Test the website in different browsers and on small phones
- Improve the guides, or translate one
- Make the browser tests find Chrome on every system

## Before anyone uses it for real work
- Test the Android app on several real phones: GPS, battery, weak internet, a full working day
- Independent security check
- Legal check of the privacy notice, country by country
- Practise a backup and restore on a real server

## Dealer and distributor features
- Price lists by shop type, and quantity discounts
- Credit limits for shops
- Batch numbers and expiry dates
- Barcode scanning
- Packs and units (box, piece, kilo)
- Supplier returns and damaged stock
- Photo or signature when goods are delivered
- Tax invoices, GST e-invoices for India and other countries' rules

## Platform
- Screens in more languages, starting with Indian languages and Arabic
- PostgreSQL support for larger companies (draft in `docs/POSTGIS-MIGRATION.sql`)
- Better delivery planning with van capacity and traffic
- Optional online payment through the company's own provider
- iPhone app

## Optional AI assistant contributions
- [AI setup and contributor guide](docs/AI-ASSISTANT.md): mock-tested read-only reports with bring-your-own provider keys. Help with provider compatibility tests, localized reports, deterministic data visualizations and human-confirmed workflow proposals. No automated business mutations or personal-data export.
