# Poultrix 2.0 — Expo SDK 58 TypeScript frontend

Poultrix is a poultry farm management and marketplace frontend with separate Farmer, Seller, Buyer and Admin workspaces. This release uses bag-based feed stock and consumption, final batch profit/loss reports, direct PDF downloads, native Back/Forward history and a stronger sky-blue theme. It includes a configurable authenticated API adapter.

## Run

Use Node.js **22.13+ or 24.3+**, npm and an Expo Go client supporting **SDK 58**. The tested Node version is 24.13.0.

Extract the ZIP and open a terminal inside `Poultrix`:

```sh
npm ci
npx expo start --clear
```

Scan the QR code with Expo Go. Phone and computer must be on the same Wi-Fi. Press `w` for the browser preview. If necessary, use `npx expo start --tunnel` and install the tunnel dependency when prompted. On Windows, `Start-Poultrix.cmd` can install dependencies and start Expo.

This project now uses **Expo 58 / React Native 0.88.1 / React 19.3 / TypeScript 6**. Do not open it with an SDK 55 client. Do not copy an older `node_modules` folder into this release; use the included lockfile and `npm ci`.

## Demo mode

The default configuration runs a local demonstration workspace through Landing → Try demo → role selection. New Farmer, Seller and Buyer accounts can also be created locally. Public registration does not offer Admin.

| Role   | Email            | Demo password |
| ------ | ---------------- | ------------- |
| Farmer | faruk@user.com   | Poultrix123!  |
| Seller | faruk@seller.com | Poultrix123!  |
| Buyer  | faruk@buyer.com  | Poultrix123!  |
| Admin  | faruk@admin.com  | Poultrix123!  |

All four sample profiles are named **Faruk Ahmed**. The password remains **Poultrix123!**. Existing sample identities using the previous demonstration email domain migrate when loaded; custom accounts remain.

These are local demonstration credentials, not secure production accounts. Do not enter real passwords or confidential business information in demo mode. Records remain on the current device and do not synchronize across phones.

## Dashboard, farm records and exports

The farmer dashboard shows live birds, active batches, active-batch costs/revenue/profit or loss/mortality, active flocks, today/overdue priorities and quick actions. Greetings follow the same location timezone as the clock.

Active-batch costs include chick placement, consumed feed at the lot purchase cost per bag, administered medicine at purchase cost per unit, and expenses allocated to those batches. Shared unused inventory is not allocated to active batches. Wastage without a batch allocation remains outside this batch-specific estimate. Revenue includes delivered/completed linked orders plus manually recorded revenue allocated to the batch. Only open batches in Available sheds count toward active totals. Cleaning/Inactive sheds pause their batches in active lists; their historical records remain available in All batches reports. No unrecorded or shared costs are estimated.

Production types are Broiler, Color Bird, Sonali and Layer. Received bags are required and drive inventory. Received kg is optional information. Daily consumption and feed wastage use bags, including fractional consumption; received bags must be a positive whole number. Low-stock warnings appear at 5 bags or fewer. No bag weight is assumed. Health supplies is now named Medicine.

**PDF export:** Reports selects active batches, all batches or one batch and includes chick/feed/medicine/other costs, revenue, profit and loss. Closed-batch calculations are final; other batches show totals to date. A flock card opens its full financial summary and PDF export. Farm modules and Settings also export authorized data; passwords/tokens and photos are omitted. Web exports download a real `.pdf` file directly using embedded Latin/Bengali fonts—no print dialog or pop-up. Android generates a PDF and opens the system folder picker: select an allowed folder (for example a Poultrix subfolder under Downloads). iOS opens native sharing, where Save to Files can be chosen. Native folder/share behavior needs physical-device verification.

There are no workspace Back/Next buttons. Android hardware Back restores the preceding page; browser native Back/Forward restores page/search/filter history. Public login/registration/recovery routes retain their order. Profile has Sign out near its heading and at the bottom. Dashboard priorities are view-only links to the task module; task and daily-log creation happen in their main modules.

## Existing local data

The local storage key is preserved. Previous kg records migrate to bags only when a feed lot records both received kg and received bags. The original kg values remain on legacy records for traceability. A lot without a known ratio is marked **Bag count needed**; edit its received bags and preserve/enter the received kg to complete conversion. Consumption is blocked for an unresolved lot instead of inventing a 50 kg bag weight.

## What changed

- Capitalized **Poultrix** and the custom chicken logo remain.
- A deeper sky-blue light theme and navy dark theme remain, with persistent appearance preferences.
- Large dashboard marketing panels were replaced by concise task bars; summary cards and section headings open their related features.
- English and Bengali cover navigation, dashboards, form labels, options, validation messages, reports, notifications and explanatory text. The selected language persists after reload.
- Bengali mode uses Bengali numbers and location-formatted date/time. English mode uses English interface text. Credentials, email addresses, URLs, identifiers and user-entered data retain their original values where accuracy requires it; the app does not translate or change stored business data.
- The dashboard shows a ticking local clock, date, selected location, current weather observation, temperature and humidity.
- Application entry, domain operations, models, translations, services and components are TypeScript. JavaScript remains only in the Metro build configuration.
- A typed API adapter is wired to the screens. Switching to server mode changes login, registration, password recovery, workspace reads, mutations and photo uploads to network requests.

## Language and appearance

Use the language button in the header to switch the whole interface. The button shows `EN` in English mode and `বাংলা` in Bengali mode. Profile contains the full language selector.

The moon/sun icon switches appearance. Profile and Settings also offer Light and Dark. Language and theme preferences are stored independently of farm records.

## Location, date and weather

The initial location is explicitly **selected Dhaka**, not a claimed GPS location. Choose **Change location** to select a Bangladesh city, or **Use device location** to request foreground location permission. Permission is requested only after that action. If permission is refused, manual selection still works.

- The 12-hour clock displays AM/PM in both languages (Bengali mode keeps Bengali digits) and updates every second using the selected place’s timezone. Weather responses can supply the timezone for GPS coordinates outside Bangladesh.
- Current weather is fetched from Open-Meteo and refreshed approximately every ten minutes and when the app returns to the foreground.
- Temperature is a provider weather observation/model value, not a sensor reading from the poultry shed. Observation time and provider attribution are displayed.
- A failed request shows an error. A previous cached observation may remain with a cached label; no invented temperature is substituted.
- Selecting a new location clears the previous location’s displayed weather while the new request loads.
- Weather needs internet. The clock remains usable offline. Device permission, GPS and native sharing still require testing on a physical phone.

Open-Meteo’s free endpoint is used for this **non-commercial educational project**. Commercial deployment needs an appropriate provider plan or a backend weather proxy. Review [Open-Meteo terms](https://open-meteo.com/en/terms) and [API documentation](https://open-meteo.com/en/docs). Attribution is included in the app.

## Connect your backend

Copy `.env.example` to `.env` and set:

```dotenv
EXPO_PUBLIC_DATA_MODE=api
EXPO_PUBLIC_API_BASE_URL=https://your-server.example.com/api/v1
EXPO_PUBLIC_WEATHER_URL=https://api.open-meteo.com/v1/forecast
```

Restart Expo with `npx expo start --clear` after changing environment variables. On a physical phone, `localhost` means the phone, not your computer. For development use a reachable LAN address; production server mode requires HTTPS.

API mode requires `feedUnitVersion: 2` in every workspace snapshot. The client rejects old server units rather than interpreting kg as bags.

API mode:

- Removes the public one-click demo entry block.
- Uses server-issued identity and authorized workspace snapshots.
- Sends authenticated, revision-aware change sets with idempotency IDs.
- Replaces local records only after an authoritative server response; failed requests do not commit fictional records.
- The refresh control beside the dashboard’s server badge reloads the latest authorized workspace, including changes made by other participants.
- Retries once after an expired access token by calling the refresh endpoint.
- Uses native SecureStore for refresh tokens. Browser tokens remain in memory; browser reload requires sign-in again. API workspace data is not persisted to the demo database.
- Uploads selected photos through `/media` rather than putting base64 images in record commands.
- Keeps local Admin demo reset unavailable in API mode.

**A backend is not included or deployed.** Implement the contract in [backend contract](docs/BACKEND_CONTRACT.md). The adapter was tested against mocked server responses, including login, authenticated changes, token refresh and validation failure. That is not a test of a live Express/MongoDB deployment.

`EXPO_PUBLIC_*` values are public application configuration. Never place database passwords, JWT signing keys or private service keys there.

## Feature coverage

The existing 15 feature areas remain: accounts/profiles; role dashboards; farms/sheds; flock lifecycle and movements; daily records/growth; feed and wastage; medicine/treatments; layer eggs; expenses/revenue; tasks/notifications; listings/search; cart/orders/payments; source-attributed prices; reports/export; administration/complaints/audit.

Core safeguards include stock checks, duplicate log prevention, immutable placement/movement history, referenced-record deletion protection, inventory cost deduplication, order reservations, dispatch deduction, withdrawal warnings and admin correction reasons. The server must independently enforce every rule in API mode.

Payments are manual records, not real payment transfers. Market prices remain source-attributed Admin entries, not a connected live price API. Push notifications/SMS are not connected. Financial summaries are simplified recorded-cost estimates; the in-app report explains included costs and all-history scope.

## Code structure

```text
App.tsx                         # Expo entry bridge
src/
  app/                          # Provider composition and workspace orchestration
    navigation/routes.ts        # Role navigation and farm destinations
    providers/                  # Theme and locale providers
    WorkspaceController.ts      # Typed feature-screen boundary
  features/
    auth/                       # Landing, login, registration, recovery and demo
    dashboard/                  # Role dashboard and location/weather panel
    farm/                       # Farm records, flock, reports and summaries
    marketplace/                # Listings, cart, orders and market prices
    account/                    # Profile, preferences and notifications
    admin/                      # Users and moderation
    records/                    # Shared record detail workflows
  domain/                       # Types, schema catalog, seed, selectors, commands
  services/                     # API, authentication, changes, config and weather
  shared/
    branding/                   # Chicken logo
    i18n/                       # Translation helpers and Bengali resources
    ui/                         # Reusable controls and styles
    utils/                      # Time formatting
tests/                          # Domain, service and browser workflow checks
docs/                           # Backend contract and verification report
```

Public navigation follows Landing → Log in / Create account. Login contains the sign-in form, recovery link and registration link. Demo roles have their own screen. The landing screen fits a mobile viewport without scrolling; forms scroll when needed for small screens or the keyboard. Android Back returns to the immediate previous destination.

Dynamic schema forms retain extensible fields; security-critical authentication, mutation and weather interfaces have explicit types. Strict TypeScript checking is enabled; application JavaScript and `@ts-nocheck` are not used.

## Check the project

```sh
npm run check
npm test
npx expo install --check
npx expo-doctor
npx playwright install chromium
npm run test:ui
npm run build:all
```

For the backend-adapter browser test, start the regular web preview on port 8110 with `npm run web -- --port 8110`, then run `npx playwright test --config playwright.api.config.ts`. This test injects a development-only configuration and mocks network responses. Production bundles ignore that override. The regular UI suite uses `POULTRIX_TEST_PORT` or port 8081 by default.

See [verification results](docs/VERIFICATION.md) for the final results and testing limits. Compiled native bundles are not APK/IPA files.
