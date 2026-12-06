# Poultrix

Poultry farm management and marketplace app built with React Native, Expo SDK 58, TypeScript, Express and MongoDB Atlas. Frontend and backend remain in separate folders.

**Current app release:** 2.3.2 · **Android package:** `com.poultrix.mobile`

## Live service

- Website: https://poultrix-faruk.vercel.app
- API: https://poultrix-api-4w30.onrender.com
- Privacy: https://poultrix-faruk.vercel.app/privacy.html

The live website and live APK use HTTPS and work across internet connections. Render Free sleeps when idle, so its first request may take a minute. The client waits for backend readiness.

## Roles

| Role | Access |
| --- | --- |
| Farmer | Farm operations, batch records, inventory, finance, reports and selling farm produce. |
| Seller | Product listings, incoming marketplace orders, fulfillment and payment records. |
| Buyer | Marketplace browsing, saved products, cart, purchases, reviews and complaints. |
| Admin | User and identity administration, listing moderation, categories, reference prices, orders, complaints and audit records. |

Each role has its own dashboard and navigation. Backend authorization enforces record ownership and role permissions. Public registration supports Farmer, Seller and Buyer; administrator accounts are provisioned separately.

## Core features

| # | Feature | Included behavior |
| --- | --- | --- |
| 1 | Authentication | Password registration/login, refresh sessions, sign out, password changes and Google sign-in/account linking. Recovery-email delivery requires SMTP configuration. |
| 2 | Farm dashboard | Active birds and batches, allocated costs, revenue, profit/loss, mortality, priorities and feature shortcuts; location-based weather and a 12-hour clock with AM/PM. |
| 3 | Farms and sheds | Broiler, Color Bird, Sonali and Layer operations; shed capacity, available/cleaning/inactive status and farm archiving. |
| 4 | Batch lifecycle | Placements, bird arrivals/transfers/removals, stock validation, batch summaries and closing depleted batches. Cleaning/inactive sheds are excluded from active totals. |
| 5 | Daily observations | Feed consumption in bags, mortality, optional water, sample weight, temperature, humidity, notes and record photos. |
| 6 | Feed inventory | Received bags, optional kg information, purchase costs, lots, expiry, usage, wastage and a five-bag low-stock threshold. |
| 7 | Medicine and treatments | Supply quantities/costs/expiry, scheduled and administered records, instructions, follow-up and withdrawal dates, and attachments. |
| 8 | Egg production | Layer-batch collections, damaged eggs, grading, tray sizes and linked egg stock. |
| 9 | Finance | Batch expenses and manual revenue, paid/unpaid amounts, receipts, allocated inventory costs and marketplace revenue. |
| 10 | Tasks | Batch-linked tasks, due dates, daily/weekly recurrence, completion and dashboard priorities. |
| 11 | Marketplace | Role-based product listings, categories, photos, moderation, search, available stock, saved products and cart. |
| 12 | Orders and settlement | Checkout, reservations, acceptance, preparation, dispatch, delivery, completion, cancellation, payment history and buyer-approved final-weight invoices. Payment entries record payments; no online payment gateway is integrated. |
| 13 | Bangladesh market prices | Official DAM/MoA retail and wholesale reports, selected market/date, source attribution, observation dates and clearly labelled cached/unavailable results. |
| 14 | Reports and PDF | Batch-wise and combined active-batch costs, revenue, profit/loss and PDF exports for reports and accessible records. |
| 15 | Accounts and administration | Editable profiles and saved avatars, separate Bengali/English interfaces, light/dark themes, notifications, reviews, complaints, moderation and audit history. |

## Technology stack

- **Frontend:** React Native, Expo SDK 58, React, TypeScript and React Native Web.
- **Backend:** Express 5, TypeScript, Zod validation and token-based authentication.
- **Storage:** MongoDB Atlas, Mongoose, transactions and GridFS image storage.
- **Hosting:** Vercel for the website; Render for the API.
- **Checks:** Node/tsx tests, Playwright browser tests and GitHub Actions.

## Folder structure

```text
Poultrix-React-Native/
|-- .github/workflows/          Automated project checks
|-- frontend/                  React Native application and web client
|   |-- assets/                App icons, rooster artwork and Bengali font
|   |-- plugins/               Expo native-build configuration
|   |-- scripts/               Frontend build utilities
|   |-- src/
|   |   |-- app/               Application shell, navigation and providers
|   |   |-- features/
|   |   |   |-- account/       Profile, settings and notifications
|   |   |   |-- admin/         User administration and moderation screens
|   |   |   |-- auth/          Landing, login, registration and Google sign-in
|   |   |   |-- dashboard/     Role dashboards, clock and weather
|   |   |   |-- farm/          Farms, batches, inventory, finance and reports
|   |   |   |-- marketplace/   Products, cart, prices and order workflows
|   |   |   `-- records/       Record details and related actions
|   |   |-- domain/            Types, calculations and client domain behavior
|   |   |-- services/          API client, images, weather and PDF services
|   |   `-- shared/            Reusable UI, localization, branding and media
|   |-- tests/
|   |   |-- ui/                Playwright interface regression tests
|   |   `-- live-api/          API-connected browser integration tests
|   |-- App.tsx                Root application component
|   |-- app.config.js          Expo runtime/native configuration
|   |-- app.json               Expo application metadata
|   |-- eas.json               EAS build profiles
|   |-- vercel.json            Website hosting configuration
|   `-- README.md              Frontend setup and commands
|-- backend/                   Express API and background services
|   |-- src/
|   |   |-- db/                Models, persistence and transactions
|   |   |-- domain/            Server-side business rules and calculations
|   |   |-- lib/               Shared security and validation utilities
|   |   |-- modules/
|   |   |   |-- auth/          Password sessions and Google verification
|   |   |   |-- mail/          Recovery-email delivery worker
|   |   |   |-- market/        Official price connectors, caching and sync
|   |   |   |-- media/         Validated uploads and signed image access
|   |   |   `-- workspace/     Role-scoped reads and validated mutations
|   |   |-- scripts/           Database checks and administrative commands
|   |   |-- app.ts             Express routes and middleware
|   |   |-- config.ts          Environment validation
|   |   `-- server.ts          API startup
|   |-- tests/                 API, security, provider and domain tests
|   |-- Dockerfile             Backend container build
|   |-- compose.yaml           Local container configuration
|   `-- README.md              Backend setup and commands
|-- scripts/                   Deployment checks and brand-asset generation
|-- render.yaml                Backend hosting definition
`-- README.md                  Project overview and integration guide
```

Frontend unit tests also live directly under `frontend/tests/`. Dependency folders, build output, private environment files and signing credentials are omitted from this overview. The client and server keep separate dependencies, environment configuration and build commands.

## APIs and integrations

| Integration | Purpose | Connection |
| --- | --- | --- |
| Poultrix REST API | Authentication, role-scoped records, orders, uploads and market reports. | `https://poultrix-api-4w30.onrender.com/api/v1` |
| Open-Meteo Forecast API | Current temperature, humidity, weather code and location timezone. | `GET https://api.open-meteo.com/v1/forecast` with coordinates and `timezone=auto`. |
| Ministry of Agriculture / DAM public service | Bangladesh market catalogue, commodity/unit names and dated market price reports. | `https://moa-services.com/agri-service/`; details below. |
| Google Identity Services | Web Google sign-in and verified identity tokens. | Web SDK: `https://accounts.google.com/gsi/client`; backend verification uses `google-auth-library`. Android uses the native Google sign-in SDK. |
| Expo Location | Device coordinates after explicit location permission. | Device/browser location APIs; manually selectable Bangladesh cities are also available. |
| MongoDB Atlas and GridFS | Persistent records, accounts, report snapshots and uploaded images. | Server-side database connection, not a public frontend REST API. |
| SMTP (optional) | Password-recovery email delivery. | Configurable mail provider; production delivery is not yet configured. |

The default Open-Meteo and DAM integrations do not require API keys. Google sign-in requires configured OAuth client IDs and authorized origins/package signatures. Provider usage terms and availability still apply. Vercel and Render host the application; they are not commodity-price providers.

The active DAM/MoA adapter uses these upstream paths:

```text
GET  common-all-dropdowns
POST crop-price-info/reports/price-report/market-daily-price-report
GET  crop-price-info/reports/price-report/daily-price-scroll
```

The scroll endpoint supplies candidate report dates; the app fetches actual market-specific prices separately. The legacy TCB connector is retained in the source but is not an active selectable source while its TLS certificate chain fails validation.

### Main application endpoints

All paths below are relative to `/api/v1`. Protected endpoints require a bearer access token.

| Area | Endpoints |
| --- | --- |
| Password authentication | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` |
| Password maintenance | `POST /auth/password`, `/auth/recover`, `/auth/reset` |
| Google authentication | `GET /auth/providers`; `POST /auth/google/challenge`, `/auth/google`, `/auth/google/link` |
| Workspace | `GET /workspace`, `POST /workspace/commands` |
| Images | `POST /media`, `GET /media/:id/url`, signed `GET /media/:id` |
| Official prices | `GET /market-prices/markets`, `GET /market-prices` |

`GET /health` and `GET /ready` are served at the API origin outside `/api/v1`.

## Local development

Use Node.js 24. Copy the sample environment files into private `.env` files and supply your own values. Never commit secrets or Android signing credentials.

```sh
cd backend
npm ci
npm run db:check
npm run dev
```

In a second terminal:

```sh
cd frontend
npm ci
npx expo start --clear
```

Frontend API mode requires `EXPO_PUBLIC_DATA_MODE=api` and `EXPO_PUBLIC_API_BASE_URL` ending in `/api/v1`. The deployed API is `https://poultrix-api-4w30.onrender.com/api/v1`. Only explicit LAN previews should enable `EXPO_PUBLIC_ALLOW_LOCAL_API=true`. Google native sign-in requires a standalone APK; Expo Go supports password sign-in.

See [backend README](backend/README.md) and [frontend README](frontend/README.md) for commands and environment examples.

## Market prices

The app reads the public Ministry of Agriculture/DAM JSON service used by its own [market report portal](https://moa-services.com/market-directory/market-daily-price-report). No paid API key is needed. This is a public website integration; the upstream service can change or become unavailable.

Four Dhaka markets are supported: Karwan Bazar, Mirpur 1 Number Bazar, New Market and Dhaka Sadar. The adapter maps their legacy app identifiers to the current government identifiers. It looks up official commodity names and measurement units and preserves the source's retail or wholesale price range in BDT. Bangla names and units are returned when available.

If a requested day has no report, the adapter checks recent published observation dates and fetches the same market and price basis. It never substitutes a national average for an individual market. The actual observation date remains visible. Reports up to seven days earlier can be used as newly fetched fallback; previously saved reports can be older and are labelled accordingly. No sample prices are substituted for a failed live request.

Published reports are stored in MongoDB `marketreports`, separate from admin-entered reference prices. In-process and persisted caches reduce upstream calls. An hourly worker refreshes default reports. The legacy TCB adapter remains available in the backend, but its live certificate chain currently fails validation; it is not offered as a working source selector in the app. TLS verification remains enabled.

```sh
cd backend
npm run prices:check
npm run prices:check -- 2026-12-03 263
```

Authenticated API:

```text
GET /api/v1/market-prices/markets
GET /api/v1/market-prices?source=dam&market=263&basis=retail&date=2026-12-06
```

`date` is the observation date; `requestedDate` is the user's selected date. `availability` distinguishes a fresh report, an unpublished date and an unavailable source. Exact units matter: wholesale observations can be per quintal rather than per kilogram.

## Checks

```sh
cd backend
npm run check
npm test
npm run build
```

```sh
cd frontend
npm run check
npm test
npm run test:ui
npm run build:web:production
```

Backend tests use disposable MongoDB replica sets, not the configured customer database. Their initial run may download a MongoDB test binary. A trusted existing binary can be provided through `MONGOMS_SYSTEM_BINARY`.

GitHub Actions runs TypeScript checks, unit/integration tests, production dependency audits, deployment checks, the backend build and the frontend production web export on every push and pull request. Browser checks run separately with `npm run test:ui`.

## Live sample workspace

Owner-provisioned sample accounts and their records are stored in the live Atlas database, so the website and APK show the same data after login. Existing farmer records were preserved. The added dataset includes four active production batches and one closed cycle, linked feed/medicine use, daily observations, eggs, finance, tasks, sample product listings, orders, payments, weight settlement, reviews, saved items and a support case. Sample listings and transactions are labelled as demonstrations.

Passwords, account exports, database dumps and private provisioning scripts are not source code and are not committed. Back up Atlas and GridFS separately. Do not run `seed:demo` against a populated live database; that command requires an empty account collection.

## Deployment and storage

Render uses `backend/`, Node 24, `npm ci --include=dev && npm run build`, `npm start`, and `/ready` as its health check. Vercel uses `frontend/` and the committed `vercel.json`. Set production environment variables in each service; server secrets belong only on the backend. MongoDB Atlas must allow the backend's outbound connection and support transactions.

`scripts/configure-live.mjs --api <HTTPS_API_ORIGIN> --web <HTTPS_WEB_ORIGIN>` generates ignored private production configuration from existing local Atlas settings. `node scripts/check-live.mjs <HTTPS_API_ORIGIN> <HTTPS_WEB_ORIGIN>` checks health, database readiness, CORS and website availability. Keep exact production web origins in backend CORS and the Google Web OAuth client.

Google login uses verified Google identity tokens with nonce challenges. Google OAuth is configured for the web origin and Android package `com.poultrix.mobile`; updates must retain the original private signing key. Images are uploaded to MongoDB GridFS and served through signed URLs. Back up the database and `media_blobs` collections. Legacy local disk images are supported but require migration when moving servers.

Production SMTP is not configured; recovery-email delivery needs a real SMTP provider and verified sender. APK compilation and signature checks do not replace physical-device checks for Google login, PDF viewer handoff and photo selection.

## Appearance

Google sign-in is available on the landing, login and registration screens independently of the password form. A first-time Google user chooses Farmer, Seller or Buyer without entering a manual registration form. Google proofs waiting for role selection stay in memory only; expired proofs require a fresh Google sign-in.

The original two-tone rooster mark is stored in `frontend/assets/rooster-mark.svg`. Run `node scripts/generate-brand-assets.mjs` after backend dependencies are installed to regenerate app icons and light/dark marks. No watermarked stock preview is bundled. Market prices has its own cash-icon navigation entry.

Light and dark themes use teal, mist and deep blue-green surfaces, inspired by the selected smart-home mobile reference. Compact cards, a two-column quick-action grid and clear focus states keep farm workflows readable. Bengali uses bundled Noto Sans Bengali (SIL Open Font License) with separate translations and larger line spacing; the font does not require a network request.

## Author

**Faruk Ahmed** · Project author and maintainer

- GitHub: [srfarukahmed](https://github.com/srfarukahmed)
- Repository: [Poultrix Mobile App Full Stack](https://github.com/srfarukahmed/Poultrix-Mobile-App-Full-Stack)
- Contact: [srfarukahmed@gmail.com](mailto:srfarukahmed@gmail.com)

## Repository and credential handling

This public repository contains source code and configuration examples. Login credentials, tokens, database connection secrets, signing keys and private account exports must remain outside Git. Use the hosting environment settings and ignored local environment files for private values.

For security reports, contact the maintainer privately rather than posting credentials or personal data in a public issue.
