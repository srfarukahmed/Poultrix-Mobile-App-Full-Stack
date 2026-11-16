# Poultrix API — Express, TypeScript and MongoDB

This server implements the included mobile app's API contract. It uses real MongoDB storage and transactions, not the frontend's local demo database.

## Start with your MongoDB replica set or Atlas

Use Node.js 22.13+ or 24.3+. Commands below run inside `backend`:

```sh
npm ci
npm run setup:env
```

Edit the generated **private `.env`**. Set `MONGODB_URI` to an Atlas connection string or a running replica set. A standalone `mongod` cannot provide the transactions required here; the server checks this at startup. `setup:env` generates distinct random secrets and never overwrites an existing file.

```sh
npm run build
npm start
```

For development, use `npm run dev`. Health endpoints are `GET /health` and `GET /ready`; the default API base is `http://localhost:5000/api/v1`.

For a physical phone, set `PUBLIC_BASE_URL=http://YOUR_COMPUTER_LAN_IP:5000` and use the same reachable host in the frontend API URL. `localhost` on a phone refers to the phone. Production `PUBLIC_BASE_URL` must use HTTPS behind your reverse proxy. Configure `TRUST_PROXY_HOPS` only for your actual trusted proxy topology; leave it at zero for local direct access.

## Local Docker option

After creating `.env`, Docker Desktop/Compose can run a local MongoDB replica set, the API, and Mailpit:

```sh
docker compose up --build -d
```

This Compose file is for **local development**. MongoDB and Mailpit ports bind only to the local machine. Database and uploaded-media volumes persist when containers restart. MongoDB initialization is idempotent and does not erase existing data. Mailpit's local inbox is `http://localhost:8025`.

For production, use authenticated MongoDB/Atlas with TLS, durable media storage, HTTPS and your SMTP provider. Do not deploy the local unauthenticated database configuration to a public network. The API process can be built from the included Dockerfile independently.

## Accounts and demo data

The normal database starts with product categories and **no sample users**. Public registration accepts Farmer, Seller and Buyer. Admin creation is a separate CLI operation.

For an empty development database, set `ALLOW_DEMO_SEED=true` and `DEMO_PASSWORD=Poultrix123!` in private `.env`, then run:

```sh
npm run seed:demo -- --confirm
```

Seeding refuses production mode and an existing account database. It never deletes customer records. Four sample profiles use **Faruk Ahmed**:

| Role   | Email            |
| ------ | ---------------- |
| Farmer | faruk@user.com   |
| Seller | faruk@seller.com |
| Buyer  | faruk@buyer.com  |
| Admin  | faruk@admin.com  |

For Docker, set those variables in `.env`, rebuild/recreate the API container if necessary, then run `docker compose exec api node dist/scripts/seed-demo.js --confirm`.

For a separate administrator, set `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` in the operator environment and run `npm run admin:create`. The admin password must be at least 12 characters. Remove it from the environment after provisioning. There is no public endpoint that assigns Admin.

Device-local demo records are not silently imported into MongoDB. Server accounts and data are separate from local app demonstration data.

## Connect the mobile frontend

From `backend`, `npm run connect:frontend` creates `../frontend/.env` for local API mode if it does not exist. To target a phone-reachable host, set `FRONTEND_API_URL` before running it, or edit the frontend file:

```dotenv
EXPO_PUBLIC_DATA_MODE=api
EXPO_PUBLIC_API_BASE_URL=http://YOUR_COMPUTER_LAN_IP:5000/api/v1
EXPO_PUBLIC_WEATHER_URL=https://api.open-meteo.com/v1/forecast
```

Then run `npm ci` and `npx expo start --clear` in the sibling `frontend` directory. Browser origins must be listed in backend `CORS_ORIGINS`, such as `http://localhost:8081`. Native apps still require bearer authentication. Never place server secrets or the database URI in `EXPO_PUBLIC_*` variables.

## Endpoints

All paths below use `/api/v1`.

| Method / path              | Purpose                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------- |
| POST `/auth/register`      | Register Farmer/Seller/Buyer; returns authenticated session and authorized workspace  |
| POST `/auth/login`         | Password verification and session creation                                            |
| POST `/auth/refresh`       | One-time refresh rotation; replay revokes that token family                           |
| POST `/auth/logout`        | Revoke the refresh family and its access tokens                                       |
| POST `/auth/recover`       | Generic response; enqueue a one-time recovery email when the account exists           |
| POST `/auth/reset`         | Consume recovery token, update password, revoke previous sessions                     |
| POST `/auth/password`      | Authenticated password change; current password required; sign in again afterward     |
| GET `/workspace`           | Role-filtered authoritative snapshot, including `revision` and `feedUnitVersion: 2`   |
| POST `/workspace/commands` | Validate and atomically apply one primary business operation plus its derived changes |
| POST `/media`              | Validate/resize an uploaded JPEG/PNG/WebP; return a signed image URL                  |
| GET `/media/:id`           | Serve an uploaded image only with a valid short-lived signature                       |

`GET /reset-password?token=...` provides a minimal password-reset form for recovery links. JSON errors have `{error:{code,message,fieldErrors?,requestId}}`. The full snapshot and command format is in [the API contract](../frontend/docs/BACKEND_CONTRACT.md).

## Rules enforced on the server

- Passwords use salted scrypt hashes. Access JWTs are short-lived, restricted to HS256 with issuer/audience verification, and checked against active sessions/account version. Only hashes of refresh/reset tokens are stored in their token collections.
- Refresh rotation, logout, password reset, suspension and role changes revoke relevant sessions. Refresh tokens are bound to the credential version that issued them; older tokens cannot acquire a newer credential version. Password changes and resets also invalidate outstanding recovery links. Authentication/recovery and API request limits are applied.
- Farm ownership and cross-record references are validated independently of the client. Buyers cannot write farm records or seller payments; Sellers cannot operate farms. An Admin correction requires a reason of at least eight characters.
- Feed receipt bags are required; kg is optional metadata. Consumption/wastage use bags. Bird, feed, medicine, egg, capacity and reservation balances cannot become negative. Expiry and dispatch withdrawal checks are enforced.
- Client IDs can be retained, but owners, totals, order effects, notification/audit events and timestamps are server-derived. Forged audit rows, protected status changes, altered payment history and inconsistent totals are rejected.
- Checkout, reservation, dispatch, payments and acknowledged final-weight invoices use the real records. Manual payment entries are records of received funds, not transfers through a payment gateway.
- A global revision serializes command commits in MongoDB transactions. Conflicting revisions return 409. Request IDs are stored with payload fingerprints and authorization scope; duplicate deliveries cannot repeat a stock deduction or retrieve an old role's workspace.
- Snapshots omit password hashes and other users' private farm/contact records. Published product availability is computed from complete server stock/reservations. Suspended/non-selling accounts cannot receive new orders.
- Media bytes are decoded, size/pixel-limited, resized and stripped of metadata before private local storage. Filenames are server-generated. Arbitrary external photo URLs are not fetched. Image signatures expire after 15 minutes and are renewed on workspace reads.

## Recovery email

Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, optional SMTP credentials, and `MAIL_FROM`. The worker claims queued jobs, retries failures and expires recovery messages with their 30-minute links. Without SMTP configuration, jobs remain queued; the API does not pretend an email was delivered. Local Docker uses Mailpit. Recovery responses never return tokens or reveal account existence. External SMTP delivery requires your provider configuration; no real email account is bundled.

## Structure

```text
src/
  app.ts                         HTTP composition, routes and error handling
  server.ts                      Startup, readiness and graceful shutdown
  config.ts                      Validated environment
  db/                            MongoDB schemas, indexes, transactions and persistence
  domain/                        Typed schema catalog, stock rules and business commands
  modules/auth/                  Authentication, session rotation, recovery
  modules/workspace/             Proposal validation, authorization and snapshots
  modules/media/                 Validated uploads and signed reads
  modules/mail/                  Recovery-email outbox worker
  lib/                           Password hashing, errors and safe serialization
  scripts/                       Explicit demo/admin provisioning
tests/                           Real MongoDB replica-set integration and live API fixture
```

Dynamic farm module records share the indexed `Record` collection; account credentials, refresh sessions, password resets, idempotency records, media and mail jobs have separate schemas. Unique indexes cover email, record identity, daily batch/date logs, review/order identity and actor/request ID.

The snapshot API matches the current mobile app. Its global revision and full snapshots favor correctness for this project over high-throughput multi-tenant scaling. Before large-scale deployment, introduce scoped revisions/paginated endpoints, distributed rate limits, object storage, backups and operational monitoring. There is an 8 MB command-result snapshot limit. Inventory costs use recorded purchase unit costs and batch allocations; unrecorded/shared costs are not invented.

## Checks

```sh
npm run check
npm test
npm run build
npm audit --omit=dev
```

Tests launch an actual isolated MongoDB replica set through `mongodb-memory-server`, run real transactions and Supertest HTTP requests, and stop it afterward. They do not connect to your configured customer database. The first test run downloads a MongoDB binary; its cache is excluded from the ZIP. An installed binary can be supplied through `MONGOMS_SYSTEM_BINARY`.

For end-to-end browser verification, start `npm run test:live-server` here, start the frontend web preview on port 8110, then run `npx playwright test --config playwright.live.config.ts` in the frontend directory. This uses the real Express/MongoDB test fixture; only weather responses are stubbed. See [verification](../frontend/docs/BACKEND_VERIFICATION.md) for results and limits.


## DAM + TCB update

See the root README.md and VERIFICATION.md for the new MongoDB-backed price history, hourly synchronization, TCB source selector, source-check commands and certificate/publication limitations.

