# Poultrix API contract

The frontend connects through `src/services/api.ts` to the included Express/TypeScript/MongoDB server in the sibling `backend/` folder. All endpoints below are relative to `EXPO_PUBLIC_API_BASE_URL`. See `../../backend/README.md` for database, environment and startup instructions.

## Common HTTP behavior

- JSON request/response bodies, `Content-Type: application/json`.
- Authenticated requests use `Authorization: Bearer <accessToken>`.
- Production requires HTTPS. Configure appropriate CORS origins for browser previews; native apps still require authentication independently of CORS.
- Return HTTP 400/422 for invalid input, 401 for expired/invalid authentication, 403 for forbidden actions, 409 for revision conflicts, and 5xx for server failure.
- Errors use `{ "error": { "code": "VALIDATION", "message": "Optional diagnostic", "fieldErrors": {} } }`. The client displays localized messages based on response status instead of arbitrary untranslated diagnostic strings.
- Never return password hashes, plaintext passwords, signing secrets or private service keys in a workspace.

## Authentication

| Endpoint              | Request                         | Response                                       |
| --------------------- | ------------------------------- | ---------------------------------------------- |
| `POST /auth/login`    | `{email,password}`              | `SessionResponse`                              |
| `POST /auth/register` | `{name,email,password,role}`    | `SessionResponse`                              |
| `POST /auth/refresh`  | `{refreshToken}`                | Rotated `SessionResponse`                      |
| `POST /auth/logout`   | `{refreshToken}`                | 204 or JSON acknowledgment                     |
| `POST /auth/recover`  | `{email}`                       | `{message}`; do not disclose account existence |
| `POST /auth/password` | `{currentPassword,newPassword}` | 204 or JSON acknowledgment                     |

Public registration accepts Farmer, Seller or Buyer only. Admin provisioning is a separate CLI process. The server hashes passwords with scrypt, rate-limits authentication/recovery, rotates refresh tokens, and revokes sessions on logout or credential changes. Password reset uses the additional `POST /auth/reset` endpoint with `{token,newPassword}`; the backend serves the recovery form at `/reset-password`.

```ts
interface SessionResponse {
  accessToken: string;
  refreshToken: string;
  user: User; // id, name, email, role, status; NO password
  workspace: Workspace;
}
```

Access tokens stay in memory. Native refresh tokens use Expo SecureStore. The browser adapter intentionally keeps tokens in memory and requires sign-in after reload. A future browser-specific HttpOnly-cookie adapter can replace that behavior when the server supports it.

## Read workspace

`GET /workspace` returns an authorized `Workspace` snapshot directly, not `{data: ...}`. Include a string `revision` for concurrency control. Every collection below must be present as an array, even when empty:

`users, farms, sheds, batches, logs, feed, medicines, treatments, eggs, finance, tasks, products, orders, prices, complaints, reviews, cart, saved, audit, notifications, categories, movements, wastage`.

Include `version: 1` and **`feedUnitVersion: 2`**. Login, refresh, workspace and mutation snapshots must use bag units; the client rejects snapshots without the unit-version marker. See `src/domain/types.ts` and `src/domain/catalog.ts, src/domain/seed.ts and src/domain/commands.ts` for record fields and example demo records. The demo dataset is not a production database seed.

Filter snapshots by authenticated identity and role. A Farmer receives their farm records plus relevant listings/orders; a Seller receives only their commercial workspace; a Buyer receives approved marketplace data and their own purchases/cart; an Admin receives the records authorized for administration. Do not expose other farmers’ private records just because the client knows their IDs.

## Commit changes

`POST /workspace/commands` accepts one proposed atomic change set:

```json
{
  "revision": "r42",
  "requestId": "unique-client-request-id",
  "action": "Record created",
  "reason": "Administrative reason when applicable",
  "changes": [
    {
      "collection": "farms",
      "id": "client-generated-id",
      "operation": "create",
      "data": {
        "id": "client-generated-id",
        "name": "Farm name",
        "location": "Dhaka"
      }
    }
  ]
}
```

`operation` is `create`, `update`, or `delete`. Update `data` is the proposed complete record. For `cart`/`saved` rows without an explicit ID, the adapter uses `<owner>:<productId>` as a stable key. The server can preserve valid client IDs or remap them consistently in the returned snapshot.

On success, return the complete filtered authoritative `Workspace` with an incremented revision. The frontend replaces its current workspace only after success. On conflict, return 409; the client then reloads `/workspace`. It does not silently retry a conflicting business operation.

Store idempotency keys by authenticated actor plus `requestId` and return the original outcome on duplicate delivery. Access-token refresh retries preserve the same request body and ID.

### Server validation is mandatory

The change set is a client proposal, not a trusted database patch. Do not blindly apply arbitrary collection updates. Validate the actor, operation, collection allowlist, allowed fields, references, current state and all business invariants. Derive ownership from the authenticated identity. Recompute derived stock, totals, reservations, notifications and order effects on the server.

In particular:

1. A Buyer cannot write farm records, selling listings, seller payment confirmations or user roles.
2. A Seller cannot write farm operations. A Farmer can write only their own farm operations and sale records.
3. Admin corrections require a meaningful reason and server-generated audit history. Never trust a client audit row as evidence.
4. Validate cross-record references and active/closed status; prevent negative bird/feed/medicine/egg balances.
5. Apply order acceptance reservations, cancellation releases, dispatch deductions and linked farm-stock changes atomically.
6. Recalculate order amounts and settlement totals; validate buyer acknowledgment and seller-only payment recording. Payment rows do not prove external funds moved.
7. Check expiry and recorded withdrawal restrictions on the server.
8. Recompute notifications and audit events from accepted operations. Client-side notifications are suggestions, not authority to message another user.
9. Reject password/access-token/refresh-token fields in workspace commands; use authentication endpoints exclusively.
10. Preserve referenced and historical records; record corrections/reversals rather than unrestricted deletion.

With MongoDB, use transactions for affected records plus the revision/idempotency record. Maintain unique indexes for user email, daily batch/date logs, eligible review/order keys and idempotency identity/request ID.

## Media

`POST /media` is authenticated. The frontend sends `{base64,mimeType,fileName}` after image selection and rejects very large payloads locally. Return `{url: "https://..."}`. Set server body limits, validate actual image content and MIME type, enforce ownership and use controlled object storage. Recheck size on the server.

Images are referenced by URL in records. Product photos may be public; private profile/record images need an authorized signed-URL strategy. Refresh expiring URLs when returning workspace snapshots. Do not fetch arbitrary client-provided URLs without validation.

## Optional weather proxy

`EXPO_PUBLIC_WEATHER_URL` may point to your proxy. Preserve the Open-Meteo-compatible query/response shape:

- Query: `latitude`, `longitude`, `current=temperature_2m,relative_humidity_2m,weather_code`, `timezone=auto`.
- Response: `{timezone,current:{temperature_2m,relative_humidity_2m,weather_code,time}}`.

Keep private provider keys on the server. Apply caching, appropriate licensing and request limits. Current weather is not a poultry-shed sensor reading.

## Acceptance checks before production

The included backend is tested against a real isolated MongoDB replica set, and live browser tests connect this frontend to Express and MongoDB. Before deployment, configure the target database, HTTPS, SMTP, storage and backups; verify roles and native permissions on physical devices. Payment entries remain manual records. See `BACKEND_VERIFICATION.md` for the checks completed and their limits.

## Bag units, active status and batch reports

Feed records require `bags` (positive whole number). Optional `quantity` is received kg metadata. Canonical stock, daily-log `feed` and wastage `quantity` are now bags. Fractional consumption/wastage is allowed. Low stock is fixed at remaining bags <= 5. Do not infer a bag weight. Farm/batch production types accept `Broiler`, `Color Bird`, `Sonali`, `Layer`. The collection identifier `medicines` is unchanged; its UI title is Medicine.

Active-batch dashboard costs allocate consumed feed by `cost / received bags` and administered medicine by its recorded purchase unit cost, plus placement and batch-allocated manual expenses. Revenue uses delivered/completed batch-linked orders plus batch-allocated manual revenue. The server must provide authoritative batch links, records and permissions. PDF generation is client-side from the authorized snapshot; exports omit passwords/tokens and image attachments.

An active batch is open and assigned to an Available shed. Cleaning/Inactive sheds exclude the batch from active dashboard/report totals without deleting its birds, logs or lifetime financial calculation. Existing occupied sheds may be paused; new batch placement still requires an Available shed, and capacity/reference checks remain.

Profit/loss is batch-linked earned revenue minus placement, consumed feed, administered medicine and manually allocated expenses. Reports expose active/all/single-batch scopes and separate profit/loss amounts. Preserve kg legacy data during migration: only explicit lot kg/bag ratios can convert old consumption. Unresolved lots retain `feedKg` or `quantityKg` and `feedUnit: kg-legacy` until corrected. Server migrations must be authoritative and transactional before returning `feedUnitVersion: 2`.

## Official commodity prices

All four authenticated roles may read:

- `GET /market-prices/markets`: `{district:"Dhaka",markets:[{id,name,nameBn}]}`.
- `GET /market-prices?market=263&date=2025-01-15&basis=retail`: an official report.

The report contains `source`, `sourceUrl`, `market`, `district`, `date`, `basis`, `currency:"BDT"`, `fetchedAt`, `stale`, `status:"published"|"no_data"`, and `prices:[{commodity,group,unit,minimum,maximum}]`. Prices come only from the selected public DAM daily report. Supported market IDs: 263, 262, 615, 255 (Dhaka). Only retail and wholesale bases are accepted. Invalid/impossible/future dates return 422. A missing published report returns `no_data` with an empty array; an unavailable or changed source returns 503 `PRICE_SOURCE_UNAVAILABLE` unless a saved report under 24 hours old is available, in which case `stale:true` is returned with its original retrieval time. Manual admin reference records remain in `workspace.prices` and are not merged with this feed.

The source is a free public report adapter, not a documented official JSON API. Source availability and publication dates are external dependencies. See the root README for caching, limits and live-check commands.

## DAM + TCB persistence update

`source=dam` remains the default. `source=tcb` supports only `market=dhaka-city` (or omitted market) and `basis=retail`. Both sources are read-only for all authenticated roles. Reports add `sourceId`, `requestedDate` and `availability: fresh|not_published|source_unavailable`; TCB may also include `documentUrl`. Actual `date` and `fetchedAt` are preserved during fallback. Published source observations are stored outside the workspace in `marketreports`. This persistent fallback replaces the earlier memory-only 24-hour limitation; older dates always remain labelled historical. Normal server startup enables hourly synchronization of the two default retail selections. Source certificate, extraction and publication limits are documented in the root README and VERIFICATION.md.
