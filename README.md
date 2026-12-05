# Poultrix — React Native + Express + MongoDB

The project keeps separate `backend/` (Express/TypeScript/MongoDB) and `frontend/` (React Native/TypeScript/Expo SDK 58) folders.

## Start

Use Node.js 22.13+ or 24.3+.

Terminal 1:

```sh
cd backend
npm ci
npm run db:check
npm run dev
```

Terminal 2:

```sh
cd frontend
npm ci
npx expo start --clear
```

The private configurations use `192.168.0.244:5000`. Keep the phone and PC on the same Wi-Fi, then scan with Expo Go compatible with SDK 58. If the LAN IP changes, update `frontend/.env` API URL and `backend/.env` public URL, CORS origins and reset-password URL.

The existing Atlas URI explicitly selects `poultrix`. During this update the read-only database check succeeded, including replica-set/transaction support. No customer accounts were seeded and no customer data was modified during verification. The distributable source ZIP excludes private `.env` files, database files and signing credentials. Your configured files remain in the original project folder. Existing accounts stay in Atlas when you replace application source folders. Do not run demo seeding against an account database that already exists.

## Market prices

Choose **DAM** or **TCB** in the app:

- **DAM**: four named Dhaka markets (Karwan Bazar, Mirpur 1 Number Bazar, New Market and Dhaka Sadar), retail/wholesale, with report-date selection.
- **TCB**: Dhaka city retail observations, published as dated HTML/text-PDF reports. This provider does not pretend to offer individual-market or wholesale coverage.

These are free public-report connectors, not documented official JSON APIs. Neither requires an API key. They preserve the source date, source link, measurement unit and BDT range. Names quoted from an official report may remain in that report's original language.

Successful published reports are stored separately in MongoDB's `marketreports` collection, with a unique source/market/basis/date key. They cannot be edited through workspace/manual-price commands. App restarts retain these reports. The app keeps admin-entered reference records separately labelled.

A background worker runs shortly after normal backend startup and then hourly. It synchronizes default Karwan Bazar retail and TCB Dhaka city retail. Other DAM selections are fetched on demand and stored when published. Within a process, identical pending requests share a fetch and successful selections are cached for ten minutes. Recently fetched persisted records also avoid repeat external requests after a restart. Empty or failed responses have a one-minute local retry interval.

If a selected date is unpublished or the source is unavailable, the backend may return the latest stored report for the **same source, market and basis, no later than the requested date**. It keeps the original report date/retrieval time and labels the reason. An old report is never presented as today's price. An empty database and unavailable source produce a clear error, not generated sample prices. Saved reports can be older than 24 hours; their actual dates stay visible.

TCB fetching validates HTTPS and every redirect against an official-host allowlist. Responses are size-limited. Only recognizable reports with a validated observation date and explicit per-item units/prices are accepted. Text PDFs are limited to two pages and five MB; scanned images, broken fonts, unknown layouts or missing units require review and are not converted into invented observations. The connector has not been verified against a currently downloadable live TCB report because this environment rejects the site's certificate chain.

## Source checks

These commands fetch external reports without writing customer data:

```sh
cd backend
npm run prices:check
npm run prices:check -- 2025-01-15 263
npm run prices:check -- tcb
npm run prices:check -- tcb 2025-01-15
```

To intentionally fetch/store prices in the configured MongoDB database:

```sh
npm run prices:sync
npm run prices:sync -- tcb
```

Do not disable TLS verification to work around a certificate error. A saved report or official source link remains available when possible. See [verification](VERIFICATION.md) for what was actually tested.

## API

All four authenticated roles can read:

```
GET /api/v1/market-prices/markets
GET /api/v1/market-prices?source=dam&market=263&date=2025-01-15&basis=retail
GET /api/v1/market-prices?source=tcb&market=dhaka-city&date=2025-01-15&basis=retail
```

Responses retain existing report fields and add `sourceId`, `requestedDate` and `availability` (`fresh`, `not_published`, `source_unavailable`). `date` always means the actual observation date. Invalid queries return 422; unavailable sources without a saved report return 503. TCB wholesale and individual-market requests are rejected.

Sources: [DAM](https://market.dam.gov.bd/market_daily_price_report?L=E), [TCB daily retail reports](https://tcb.gov.bd/pages/daily-rmps).

## Checks

```sh
cd backend
npm run check
npm test
npm run build
```

```sh
cd frontend
npm run check:all
npm test
npm run build:all
```

Backend tests use isolated MongoDB replica sets. Their first run downloads MongoDB unless `MONGOMS_SYSTEM_BINARY` is supplied. Dependencies, builds, caches and test databases are excluded from the ZIP. See [backend setup](backend/README.md) and [frontend setup](frontend/README.md).


## Google sign-in and media

See `GOOGLE_AND_APK_SETUP.md` and `AUTOPSY_REPORT.md` for this audit, signing identity and verification scope. Google sign-in runs in the standalone APK and web; Expo Go does not contain the native Google module. Password login remains available. New uploads use MongoDB GridFS by default, with legacy disk images still supported. Back up MongoDB including the media_blobs collections.


## Live deployment preparation

The current source is prepared as version 2.2.0 for Render Free (backend), Vercel (website) and existing MongoDB Atlas/GridFS. Read [DEPLOYMENT.md](DEPLOYMENT.md) before publishing. Frontend paths are lowercase for Linux hosting. Production builds require a confirmed public HTTPS API endpoint. The previously generated 2.1.0 APK remains a local Wi-Fi preview until a new live build is generated after deployment.

GitHub Actions runs type checks, frontend/backend tests, deployment configuration tests and the backend build. Public sample environment files are provided; private production env files and signing keys are ignored.
