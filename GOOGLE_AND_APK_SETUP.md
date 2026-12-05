# Google sign-in and Android builds

Google Cloud project: Poultrix (poultrix-516116).
Account: srfarukahmed@gmail.com. Audience is External / Testing; this email is a test user.
Scopes: basic identity, profile and email only. No Gmail/Drive permissions.

Web client ID (public):
609745730140-ceop5nfsvulav5kru9hmb2m1lf01od2f.apps.googleusercontent.com

Android client ID (public):
609745730140-e67kmt397d20fhgoadchp7dsb0k7fm6b.apps.googleusercontent.com

Android package: com.poultrix.mobile
Signing SHA-1: BA:2D:78:0A:70:5B:66:12:1D:6E:77:DD:E3:9A:EA:8F:FB:89:4A:5E
Signing SHA-256: 6D:17:1B:1C:9A:E5:79:03:90:4B:CC:98:F0:66:9B:39:6B:6C:01:2E:32:22:78:B5:DA:60:43:61:33:7C:7B:17

Web JavaScript origins: http://localhost:8081 and http://localhost:8110.
No redirect URI or Web client secret is required for the GIS ID-token flow.

## Configuration

Backend private .env already has GOOGLE_CLIENT_IDS set to the Web client ID. Restart the backend after replacing code/config.
The app discovers the enabled public Web client ID through /api/v1/auth/providers.
An optional EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID can pin it at build time. Never put an OAuth client secret into the app.

Existing password accounts must sign in with their password, open Profile > Security > Connect Google, enter their current password and select the matching Google email. Email equality alone never auto-links an account.
New Google accounts select Farmer, Seller or Buyer on Registration. Google sign-in cannot self-register an Admin.

## Local APK

This local preview uses http://192.168.0.244:5000/api/v1. Run the backend and keep the phone and PC on the same Wi-Fi. A firewall must permit the Node server on your private network.
The backend PUBLIC_BASE_URL is http://192.168.0.244:5000 so signed image URLs are reachable by the phone.
There is no deployed HTTPS backend yet; this APK is a Wi-Fi preview, not an internet deployment.

The private signing key and password remain under frontend/.credentials/ in the original project. Keep an encrypted backup of that directory. It is deliberately excluded from the distributable ZIP and git. App updates must retain this signing key.

For EAS builds, the remote EAS key may be different. Register its SHA-1 as another Android OAuth client before expecting Google login to work, or import your existing key securely into EAS. Google Play App Signing has its own signing SHA-1 as well.

## Production

Deploy the Express backend with HTTPS and MongoDB Atlas, set its PUBLIC_BASE_URL and CORS_ORIGINS to the actual origins, then build with EXPO_PUBLIC_ALLOW_LOCAL_API=false and an HTTPS EXPO_PUBLIC_API_BASE_URL. The production EAS profile creates an AAB; preview creates an APK.
Add the real web origin to the existing Web OAuth client. Complete Google's production consent requirements before making sign-in publicly available. Keep support/privacy links truthful; no live domain has been invented here.

## Images

MEDIA_STORAGE=mongo stores new JPEG uploads in GridFS. JPEG/PNG/HEIC picker assets are normalized to JPEG and resized before sending; the backend validates and transforms them again. Existing disk images still need the old MEDIA_ROOT folder when migrating.
Only authorized photo references may receive renewed signed URLs. Arbitrary text fields cannot mint access to another user's image.

## Recheck

Backend: npm ci; npm run check; npm test; npm run build; npm run db:check.
Frontend: npm ci; npm run check; npm test; npm run build:web.
Browser tests: npx playwright install chromium, then npm run test:ui.
Live integration tests use a disposable MongoDB replica set through backend npm run test:live-server and frontend playwright.live.config.ts, never customer Atlas data.


## Live deployment update

See DEPLOYMENT.md for source version 2.2.0 (Android code 4), the Render/Vercel split, production HTTPS guards and the live APK profile. This document records the existing Google clients and previously generated Wi-Fi APK; it does not claim that a public deployment or a new live APK has already been created.
