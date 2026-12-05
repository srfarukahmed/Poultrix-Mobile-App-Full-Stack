# Poultrix audit — 29 November 2026

Scope: original frontend and backend under Poultrix-React-Native. Source backup is retained separately. Customer Atlas records were not seeded or used as disposable test data.

## Findings fixed

| Priority | Finding | Correction |
|---|---|---|
| High | Text containing an arbitrary media reference could obtain a signed image URL | Only authorized photo fields are signed; renewal checks ownership or role-visible photo references. |
| High | Google login had no complete server-verified implementation | Official Google token verification checks signature, issuer/audience/expiry and verified email; server nonce challenges expire and cannot be replayed. Role choices exclude Admin. |
| High | Matching email alone could permit unsafe Google linking | Existing password accounts require explicit linking with current password and matching Google identity. |
| Medium | Expired image links remained broken | Authenticated renewal endpoint and one-time image retry. |
| Medium | Camera images could fail with missing names, HEIC MIME types or oversized payloads | Normalize to resized JPEG, supply validated filename and enforce size limits on both sides. |
| Medium | Local disk uploads would disappear on ephemeral hosting | New uploads default to MongoDB GridFS; old disk images remain supported. |
| Medium | Failed saves closed forms and lost input | Preserve draft until server confirmation; show the actual error. |
| Medium | Checkout navigation preceded successful order persistence | Disable duplicate checkout and navigate only after successful server save; do not silently accept an action while another save is pending. |
| Medium | Delayed refresh/logout could overwrite another session | Guard API responses by session epoch and serialize secure token writes. |
| Medium | Release app refused the configured Wi-Fi URL | Explicit preview flag permits private LAN HTTP only; production policy requires HTTPS. |
| Medium | Expo fingerprint dependency contained a minimatch advisory | Targeted override; current dependency audits report zero vulnerabilities. |
| Build | Windows C++ file paths exceeded Ninja limits | Short build/cache directories and generated CMake object path limits; preserve configuration through Expo plugins. |
| Privacy | Image picker/development defaults requested unused microphone and overlay permissions | Block RECORD_AUDIO and SYSTEM_ALERT_WINDOW in generated Android configuration. |
| UX | Profile and Settings were dense and Sign out required scrolling | Premium responsive account layout, read-only profile summary with explicit editing, collapsible security, top/bottom Sign out, concise settings and separate language controls. |

## Verification

Frontend TypeScript check: passed. Frontend unit/domain suite: 50 passed.
Backend TypeScript check: passed. Backend production TypeScript build: passed.
Browser UI suite: 30 passed, covering roles, mobile layouts, themes, navigation history, forms, finance, bags, reports, actual PDF downloads and English/Bangla separation.
Real Express + disposable MongoDB replica-set browser suite: 7 passed. Covers farm persistence, marketplace checkout, role privacy, password/session transitions, image normalization/storage/reload, failed save draft retention and narrow Google web button layout. Google's network is stubbed only for the layout case; this is not a claim of an actual Google account login.
Atlas read-only connection check: connected to database poultrix; replica set and transactions supported.
Frontend dependency audit: 0 vulnerabilities. Backend production dependency audit: 0 vulnerabilities.

## Signed Android APK

Release build succeeded. Package com.poultrix.mobile; version 2.1.0 (3); min Android API 24, target API 36. Includes ARM64, ARMv7 and x86_64. Android apksigner verification passed (v2 signing) and zipalign 16 KB page-alignment verification passed. The signing SHA-1 exactly matches the configured Android Google OAuth client. Release is not debuggable. RECORD_AUDIO and SYSTEM_ALERT_WINDOW are absent from the final manifest.

APK SHA-256: e15f5e54b78b352cae08d4690db4b8727cc1b2dc3a34ee4e34f80724c5299570

Native C++, Java/Kotlin, JavaScript/Hermes bundle, R8 optimization and app release lint tasks completed successfully. Device execution is not claimed because the available emulator did not boot; see limitations below.

## Google Cloud

Created Poultrix project poultrix-516116, External Testing consent configuration, Web and Android clients and the authorized test account srfarukahmed@gmail.com. Only basic profile/email identity is requested. No client secret is bundled. Public IDs and signing identity are in GOOGLE_AND_APK_SETUP.md.

## External limitations

There is no deployed HTTPS backend. The APK is configured for the PC's local Wi-Fi API at 192.168.0.244:5000 and requires the PC/backend to be running on that network.
Live DAM fetch was unavailable during checks; live TCB fetch failed certificate-chain validation even when using the OS trust store. TLS verification remains enabled. Parser fixtures, persistence and API/UI behavior passed, but these live public sources cannot be declared currently operational from this machine. Missing reports never become fabricated prices.
Google Cloud clients are configured. An actual Google account login and physical-phone PDF viewer/share behavior require device verification; automated identity tests do not substitute for this. A fresh isolated API 36.1 emulator was attempted: hardware mode required unavailable active Windows hypervisor acceleration, and software mode exited before a usable device appeared. OS virtualization settings were not changed. Native launch on an emulator or physical phone is therefore not claimed.
No automated audit can guarantee the absence of every bug. This report describes the checks actually performed and their limits.

## Packaging and private files

The source ZIP keeps frontend and backend separate. It excludes .env secrets, .credentials signing material, database/media storage, node_modules and generated caches. Original private configuration remains in the original project. Keep a private encrypted backup of frontend/.credentials for future app updates. Install dependencies with npm ci in each folder.


## Deployment preparation — 6 December 2026

The current source is version 2.2.0 (Android code 4). Rechecked after restoring the supplied ZIP and applying deployment changes. Frontend 53, backend 47, deployment configuration 5, browser UI 30 and Express/MongoDB integration 7 tests passed: 142 total. Both TypeScript checks, backend production compilation and guarded production web export passed. Six newly reported dependency vulnerabilities were fixed with compatible npm audit updates; both package audits now report zero vulnerabilities.

The new live profile and hosting configuration are prepared, but no real public API URL, website URL or live APK is certified here. The earlier signed 2.1.0 APK evidence above is historical and remains a Wi-Fi preview. See DEPLOYMENT.md and verification/deployment-readiness.json for the current scope.
