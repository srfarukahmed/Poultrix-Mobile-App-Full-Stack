# Poultrix — bag inventory and final batch reports

Rechecked on 16 November 2026 on Windows, Node.js 24.13.0.

## Results

| Check                                | Result                                                                                                                     |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Runtime                              | Expo SDK 58, Expo 58.0.25, React Native 0.88.1, React 19.3.0, TypeScript 6.0.3                                             |
| Strict TypeScript                    | Passed                                                                                                                     |
| Domain/service/clock/migration tests | 42 passed                                                                                                                  |
| Previous full browser UI workflows   | 27 verified across the full suite and targeted reruns; long reload/navigation tests use the updated 120-second test budget |
| Mock API adapter workflow            | 1 passed: login, authenticated mutation, refresh/retry, rejection and credential omission                                  |
| Expo dependency compatibility        | Passed                                                                                                                     |
| Expo Doctor                          | 20/20 passed                                                                                                               |
| Android production Hermes bundle     | Compiled                                                                                                                   |
| iOS production Hermes bundle         | Compiled                                                                                                                   |
| Web production bundle                | Compiled                                                                                                                   |
| Actual PDF downloads                 | English and Bengali PDF files downloaded and checked for PDF signatures and embedded fonts                                 |
| Visual review                        | Sky-blue mobile dashboard, batch summary, Reports, Profile top Sign out, English/Bengali and light/dark layouts            |

## 16 November focused verification

- Strict TypeScript and all 42 logic/service/migration tests passed.
- All six current-request browser cases reported passing: native browser Back/Forward; active profit/loss and batch summary; required bags/optional kg and five-bag warning; cleaning-shed exclusion; actual English/Bengali PDF downloads and top Sign out; four demo-role logins. The runner was stopped after the cases completed because its auto-started preview teardown did not exit in the sandbox.
- The separate four-case appearance/navigation suite completed successfully (4 passed).
- Fresh English and Bengali PDF downloads were generated and their PDF signatures checked.
- Android, iOS and web production bundles compiled after the final icon refinement.
- Sell now uses the installed standard price-tag icon. Feed inventory uses a feed sack with a barley/grain mark.

## Current behavior verified

- Received bags are required; received kg is optional. Daily feed use and wastage subtract bags, including fractional quantities. Five bags or fewer triggers the low-stock warning.
- Legacy kg data converts only through an explicitly recorded lot kg/bag ratio. Unknown ratios retain original kg history and require correction; no bag weight is invented. Migration is idempotent and preserves the original workspace.
- Active totals include only open batches in Available sheds. Cleaning/Inactive sheds exclude their batches from active lists and totals while preserving lifetime history. Capacity and placement restrictions remain.
- Dashboard includes active cost, revenue, profit/loss and mortality. Priorities have no Add task action, and the dashboard has no Add daily record shortcut. Priority links open the main modules.
- Flock cards open a batch financial summary with placement/feed/medicine/other costs, revenue, profit/loss and PDF export.
- Reports supports active, all and single-batch scopes, individual batch calculations and aggregate totals. Closed batches are final; other batches show totals to date.
- Workspace Back/Next buttons are removed. Browser native Back/Forward restores page/search/filter state; Android Back uses the same page history. Public authentication routes retain their order.
- Profile has Sign out beside its heading and at the bottom. Four Faruk demo identities retain the requested role emails.
- Browser PDF export is a real file download, with offline Noto Sans/Hind Siliguri font resources. It no longer depends on pop-ups or print dialogs. PDF text escapes user content and omits password/token fields.
- API workspaces must include feedUnitVersion 2; old server units are rejected instead of being treated as bags.

## Limits

- UI automation uses Chromium / React Native Web. Android/iOS bundles compile, but a physical phone and APK/IPA installation were not tested.
- Android PDF saving uses the system folder picker and Storage Access Framework. iOS uses native sharing/Save to Files. These device save flows, native hardware Back, media permissions, geolocation and sharing require physical-device verification.
- This report preserves the earlier frontend checks. The current release includes a real Express/MongoDB backend; see BACKEND_VERIFICATION.md for its integration results. Real payment transfers, SMS, remote push and a live market-price feed remain unconnected.
- Financial totals use recorded data and batch allocations. Shared/unrecorded expenses and unallocated feed wastage are not guessed. Closing a batch does not make the application a certified accounting system.
- Static UI text is localized; credentials, identifiers, emails and external/user-entered records retain their stored values where accuracy requires it. AM/PM remains uppercase English in both languages.

The ZIP includes source, lockfile, font licenses, environment example, Windows starter, tests and backend contract. Dependencies, production exports, caches, traces and private environment files are excluded.
