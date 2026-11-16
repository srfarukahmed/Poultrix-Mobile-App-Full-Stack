# DAM + TCB update verification — 16 November 2026

## Delivered changes

- Separate `frontend/` and `backend/` folders retained. Original application folders on F: were not overwritten.
- Added a TCB source selector and Dhaka-city retail provider alongside DAM. TCB wholesale or individual-market queries reject instead of being labelled as supported.
- The TCB provider discovers a dated listing, reads recognizable HTML tables or a text-PDF attachment, and requires source observation date, explicit item units and valid price values. It uses the current-price column and does not substitute yesterday's comparison values. Single published values are retained as equal minimum/maximum. PDF tests use the actual PDF parser with a controlled fixture.
- Enforced HTTPS, official-host allowlists, checked redirects, bounded responses, timeouts and limited PDF parsing. Scans, missing units, unknown layouts and unverifiable dates produce an error requiring review. TLS verification remains enabled.
- Added MongoDB `marketreports` snapshots, unique by source/market/basis/date. They survive app/service restarts and remain separate from editable admin reference prices and private farm records.
- Added an hourly worker for DAM Karwan Bazar retail and TCB Dhaka city retail. Other DAM selections refresh on demand. Added an explicit `prices:sync` CLI.
- Added same-source/market/basis fallback to the latest stored observation no later than the requested date. Actual observation/retrieval dates remain unchanged, with visible source-unavailable or selected-date-unpublished labels. Historical reports may be older than 24 hours; they are never described as today's price.
- Preserved the latest user-provided private environment values, including database `poultrix` and LAN IP `192.168.0.165`. Removed a duplicated reset-password URL assignment so it consistently uses the LAN URL.

## Automated checks

| Check | Result |
| --- | --- |
| Backend TypeScript / production build | Passed |
| Backend HTTP, MongoDB, DAM, TCB, PDF and worker tests | **42 passed** |
| Frontend TypeScript | Passed |
| Frontend domain/service tests | **42 passed** |
| Browser UI tests | **28 passed** |
| Browser frontend + local Express/MongoDB integration tests | **4 passed** |
| Android, iOS and web exports | Passed |
| Backend production dependency audit | 0 vulnerabilities reported |

Total: **116 automated tests passed**. The market UI integration case checks source switching, selected queries, historical and saved-report labels and error handling using substituted external-price responses, while login uses the real isolated Express/MongoDB fixture. Backend provider tests use controlled HTML/PDF responses; the PDF extraction test executes the actual parser. Worker tests verify startup, hourly scheduling and stopping. MongoDB persistence tests verify stored-price availability through a recreated API service and rejection of unsupported scope. These tests do not certify today's external commodity prices.

## External services actually checked

### MongoDB Atlas — successful read-only check

```
connected: true
 database: poultrix
replicaSet: true
transactionsSupported: true
```

This update did not run the application worker or price-sync CLI against the customer database. It did not seed users, modify customer records or change existing accounts. Persistence tests write only to isolated temporary MongoDB test databases.

### DAM — connected, selected report empty

The live checker successfully reached the official source for **Karwan Bazar, retail, 2026-11-16**. The report returned `status: no_data` and **zero observations**. The connector did not invent price rows or copy the undated homepage ticker into today's report.

### TCB — certificate verification failed from this environment

The live checker returned:

```
UNABLE_TO_VERIFY_LEAF_SIGNATURE
```

The public daily-report listings are discoverable through official search results, but a current live TCB report could not be downloaded and verified here. System-CA mode was also tried without disabling TLS validation and did not resolve the error. **TCB integration is implemented and tested with controlled reports, but actual current TCB data is not live-verified.** Unknown/changed TCB report layouts or scanned PDFs require review; there is no promise that every future report will be machine-readable. If no successful report has ever been stored, the app cannot show an authentic saved price during a source outage. It displays an error and the official source link instead.

Both connectors are public-report adapters, not documented official free JSON APIs. Government site availability, certificate chains, publication and markup are external dependencies.

## Running the update

Install updated dependencies in both folders (`npm ci`), then start backend and frontend as described in README.md. Backend startup automatically enables scheduled price collection after connecting to MongoDB. Existing Atlas accounts remain available. No demo reseeding is needed.

Manual source checks:

```sh
npm run prices:check
npm run prices:check -- tcb
```

Intentional database-writing sync:

```sh
npm run prices:sync
```

Physical Expo Go/LAN permissions, production deployment, Docker and external SMTP were not verified in this update. The ZIP contains source and private configuration, not a deployed or installed server. It excludes dependencies, build outputs, caches, uploads, test logs/databases and browser reports. Keep the configured ZIP private.
