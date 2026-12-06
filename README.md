# Poultrix

Poultry farm management and marketplace app built with React Native, Expo SDK 58, TypeScript, Express and MongoDB Atlas. Frontend and backend remain in separate folders.

## Live service

- Website: https://poultrix-faruk.vercel.app
- API: https://poultrix-api-4w30.onrender.com
- Privacy: https://poultrix-faruk.vercel.app/privacy.html

The live website and live APK use HTTPS and work across internet connections. Render Free sleeps when idle, so its first request may take a minute. The client waits for backend readiness.

## Roles

- Farmer: farm management and selling.
- Seller: marketplace selling.
- Buyer: marketplace purchasing.
- Admin: platform management.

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
