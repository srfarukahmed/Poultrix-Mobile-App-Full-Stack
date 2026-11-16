> Historical report. The current DAM + TCB verification is in ../../VERIFICATION.md.

# Poultrix full-stack verification

Checked on 16 November 2026 on Windows with Node.js 24.13.0.

## Results

| Check                                    | Result                                                                                          |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Backend runtime                          | Express 5.3.0, Mongoose 9.12.1, TypeScript 6.0.3                                                |
| Backend strict TypeScript                | Passed                                                                                          |
| Backend production compile               | Passed; Node ESM modules emitted to backend/dist                                                |
| MongoDB HTTP/integration suite           | 23 passed against actual MongoDB 8.2.6, single-node replica set, WiredTiger                     |
| Frontend strict TypeScript               | Passed                                                                                          |
| Frontend domain/service/migration tests  | 42 passed                                                                                       |
| Live frontend/API/database browser tests | 3 passed; Express/MongoDB responses were real, only weather was stubbed                         |
| Backend production dependency audit      | 0 reported vulnerabilities in `npm audit --omit=dev` on the check date                          |
| MongoDB persistence                      | Records and sessions remained accessible after reconnecting the database and recreating the API |

## Backend cases

The final Expo frontend also compiled successfully for Android, iOS and web with the updated API adapter.

- Farmer/Seller/Buyer registration; public Admin escalation rejected; salted password hashes and private fields omitted from responses.
- Role-scoped snapshots; other farmers' private records and counterpart contact details are withheld.
- Farm records, reference ownership, bag consumption, expiry checks, capacity, non-negative stock and immutable history.
- Checkout derives seller/price/amount from server data. Reservations, cancellation, dispatch, manual payments and final-weight acceptance commit atomically.
- Idempotency fingerprints and authorization scope; duplicate requests cannot repeat deductions. Concurrent requests from one revision cannot both overwrite the workspace.
- Malformed dates, incorrect scalar types, forged owners/audit rows and protected fields reject without partial writes.
- Refresh rotation/replay detection; logout and suspension revoke sessions. A refresh token cannot cross credential versions.
- Current-password verification, password replacement, session revocation, one-use reset links and invalidation of sibling/outstanding reset links.
- Recovery requests do not reveal account existence. The SMTP worker delivered to an isolated local SMTP sink; the sent outbox body was cleared. Expired recovery jobs do not outlive their reset links.
- Admin moderation requires a reason, and a previous role's cached command response cannot restore obsolete permissions.
- Media validates actual image bytes/MIME/size, strips metadata, enforces ownership and serves expiring signed URLs.
- Recurring tasks produce server-derived next tasks. Saved state survives database disconnect/reconnect and app recreation.

## Live app cases

1. A Farmer logs in through the existing Expo frontend, creates a farm, and reads the saved record from the real API. The API data is not persisted into local demo storage.
2. A Buyer places an actual marketplace order. The server records one additional order with the correct total while withholding private farm data.
3. A new Farmer registers, changes password, signs in with the replacement password and signs out/in while the previous logout request is deliberately delayed. The old password fails and the new session still refreshes its workspace successfully.

## Scope and limits

- Tests use real MongoDB processes in isolated temporary replica sets. They do not connect to a supplied Atlas account, modify a customer database or deploy the server.
- Docker Desktop is not installed in this execution environment; the Dockerfile/Compose option is supplied for setup but container execution is not claimed as tested.
- External SMTP credentials, production HTTPS, durable media infrastructure, backups and hosting remain operator configuration. Only the local SMTP test sink was used.
- Android/iOS exports compile; physical-phone location, camera, native sharing and real LAN/hosting connectivity require device checks.
- Payments are manual accounting entries. No money-transfer provider, SMS gateway, push-notification service is connected. A public DAM daily-report adapter has since been added; see the root VERIFICATION.md for its checks and current external-service limits.
- The global revision/full-workspace approach is suitable for this project. High-volume deployment should use scoped revisions, pagination, distributed rate limits and object storage. Batch profit/loss uses recorded allocations, not guessed shared costs.

The full-stack ZIP includes both dependency lockfiles, setup scripts, environment examples, source, tests, Docker configuration and documentation. This private review ZIP retains the user-supplied backend/frontend .env files; public .env.example templates are sanitized. It excludes node_modules, database binaries/data, uploaded test media, caches, traces and compiled exports.


