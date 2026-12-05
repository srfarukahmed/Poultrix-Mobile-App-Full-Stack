# Internet deployment: Render + Vercel + MongoDB Atlas

This repository is prepared for live hosting. Committing/pushing these files does not create a live API or website. Use actual URLs assigned to your own services; never ship an APK with an example hostname.

## 1. Render backend

Create a Web Service from this repository, or import the repository-root `render.yaml` Blueprint. The source directory is exactly `backend` (lowercase).

- Runtime: Node 24; region: Singapore; plan: Free.
- Build: `npm ci --include=dev && npm run build`.
- Start: `npm start`; readiness path: `/ready`.
- `NODE_ENV=production`, `TRUST_PROXY_HOPS=1`, `MEDIA_STORAGE=mongo`, `ALLOW_DEMO_SEED=false`.
- Set the real `PUBLIC_BASE_URL` to the Render service's HTTPS origin.
- Set the private `MONGODB_URI` to the Atlas URI selecting database `poultrix`.
- Set two distinct random production secrets of at least 48 characters. The private configuration helper generates 48-byte random values, represented as 96 hexadecimal characters. Do not paste example secrets or commit them.
- Add the actual Vercel production website origin to `CORS_ORIGINS`. Do not use `*` or a blanket preview-domain allowlist.
- Set `GOOGLE_CLIENT_IDS` to the existing public Web OAuth client ID documented in `GOOGLE_AND_APK_SETUP.md`.

In Atlas Network Access, authorize the service's documented Render outbound IP ranges. Keep the database user's access limited to the required database. Do not change the cluster network allowlist automatically to all IP addresses.

New image uploads live in MongoDB GridFS, not Render's ephemeral local disk. Keep MongoDB backups. Legacy disk images must be migrated or retained on persistent hosting; they are not automatically present on a new Render instance.

Render Free sleeps after idle periods and cold starts can take time. The live frontend first waits for a bounded, read-only `/health` check, shares concurrent warm-up requests, and never blindly retries a purchase, record save or other mutation. This is not an always-on service or an uptime guarantee. The hourly price/email workers only run while the free instance is awake; market reports can also be fetched on demand.

References: [Render Free limits](https://render.com/docs/free), [Blueprint specification](https://render.com/docs/blueprint-spec).

## 2. Vercel website

Import the same GitHub repository as a separate Vercel project. Select Root Directory **frontend**, not the repository root and not `Frontend`.

The included `frontend/vercel.json` installs with `npm ci`, builds with `npm run build:web:production`, and publishes `dist`. It also rewrites browser navigation to the SPA entry point.

Configure these public variables in Vercel's Production environment:

```env
EXPO_PUBLIC_DATA_MODE=api
EXPO_PUBLIC_API_BASE_URL=https://ACTUAL-RENDER-HOST/api/v1
EXPO_PUBLIC_ALLOW_LOCAL_API=false
EXPO_PUBLIC_COLD_START_WAIT=true
EXPO_PUBLIC_WEATHER_URL=https://api.open-meteo.com/v1/forecast
```

The production build rejects missing or non-HTTPS endpoints, LAN addresses, placeholder URLs and demo mode. `ACTUAL-RENDER-HOST` above is explanatory text, not a deployable address.

Only public configuration belongs in Vercel's frontend variables. MongoDB passwords, authentication secrets, SMTP passwords and Android signing credentials never belong in the frontend.

Update Render CORS and the existing Google Web client's authorized JavaScript origins with the confirmed Vercel production origin. Google consent remains in Testing until deliberately changed. Adding a website origin does not authorize Gmail or other Google data access.

## 3. Prepare private local production files

After both real origins have been assigned, run from the repository root:

```sh
node scripts/configure-live.mjs --api https://ACTUAL-API.onrender.com --web https://ACTUAL-WEB.vercel.app
```

This requires `npm ci` in `backend`. It reads the existing private Atlas URI, generates production secrets only when needed, and writes ignored `backend/.env.production` and `frontend/.env.production` files. Existing production secrets survive reruns. It does not overwrite local Wi-Fi `.env` files or upload any values to hosting providers.

Copy backend production values privately into Render and the public frontend values into Vercel and the EAS Production environment. Render does not read your uncommitted local environment files from GitHub. Do not commit these generated files.

## 4. Live APK

The next app source version is 2.2.0, Android version code 4. The previously delivered 2.1.0 APK is still a Wi-Fi build; editing source or pushing Git does not update an installed binary.

After the real API passes verification, build the `live` EAS profile for an APK:

```sh
cd frontend
npx eas build --platform android --profile live
```

Set the actual public API URL in the EAS **production** environment first. `live` explicitly uses that environment, API mode, HTTPS and no local HTTP. The `production` profile produces an AAB for store distribution.

Keep the existing private Android signing key for updates. A different EAS/Google Play signing key needs its own matching Android OAuth SHA-1 registration. Never commit `.credentials` or passwords. Version 2.2.0's display version comes from the Expo app configuration.

## 5. Email and checks

Password-recovery delivery requires a real verified SMTP provider and sender. Local Mailpit/localhost is not production SMTP. Configure production `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` and `MAIL_FROM`. Existing database accounts do not need to be seeded again.

Read-only public deployment verification:

```sh
node scripts/check-live.mjs https://ACTUAL-API.onrender.com https://ACTUAL-WEB.vercel.app
```

This checks service identity, database readiness, the exact website CORS origin, Google provider availability and HTML delivery without writing customer records. Then verify login, a controlled photo upload/view, a controlled farm record, PDF export and Google sign-in from the actual deployed website/phone. Do not label those live checks complete before they have actually run.
