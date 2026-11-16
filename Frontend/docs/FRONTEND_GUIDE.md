# Poultrix mobile frontend

The Expo SDK 58 React Native app uses TypeScript. Setup and backend connection are documented in the root README. The full API is included in `backend/`.

## Roles and features

- Farmer: private farms, sheds, batches, daily logs, feed, medicine, treatments, eggs, finances, tasks, reports and selling.
- Seller: marketplace listings, seller orders and commercial account tools.
- Buyer: approved listings, saved products, cart, purchases, reviews and complaints.
- Admin: users, moderation, categories, source-attributed market prices, operational corrections and audit history.

Landing, login, registration and recovery are distinct screens. The navigation uses page history; Android Back and browser Back/Forward return to previous destinations. Profile has Sign out near its heading and at the bottom.

## Farm calculations

Received feed bags are required; received kg is optional. Daily consumption and wastage use bags, including fractional consumption. Five bags or fewer triggers low stock. Older local kg records convert only when their lot records an explicit kg/bag ratio; unresolved records retain their original quantities.

Active totals include open batches in Available sheds. Cleaning/Inactive sheds pause their batches in active totals while preserving the history. Costs include placement, consumed feed at lot cost per bag, administered medicine and allocated expenses. Revenue includes delivered/completed linked orders and manual batch revenue. Batch summaries and Reports show cost, revenue, profit/loss and PDF exports, including active/all/single-batch scopes.

## Language and appearance

English/Bengali and sky-blue/navy preferences persist on the device. Bengali uses Bengali digits while AM/PM remains English. The date, ticking clock, greeting and weather follow the selected location timezone. Weather is a provider observation, not a shed sensor.

## PDF and media

Web PDF export downloads an actual file with embedded Latin/Bengali fonts. Android opens a folder picker to save the PDF; choose an allowed subfolder such as Downloads/Poultrix. iOS uses native sharing/Save to Files. These native save/permission flows still need physical-device testing.

In server mode, image selection uploads validated bytes to the API. Signed image URLs expire; workspace refresh renews them. Set the backend PUBLIC_BASE_URL to the same phone-reachable host as the API URL.

## Local demonstration versus server data

Without an API configuration, the app runs the device-local demonstration. Its four Faruk Ahmed accounts use the requested role emails and `Poultrix123!`. These records do not synchronize or silently import into MongoDB.

Use `npm run connect:frontend` from `backend` to generate a local API configuration. Server mode uses server accounts, authorized snapshots, transactional mutations and the MongoDB dataset. Browser tokens stay in memory and require sign-in after reload; native refresh tokens use SecureStore. The backend's optional development seed creates separate MongoDB demo accounts.

The API adapter handles revision conflicts, refresh-token retries, authoritative responses and uploads. A delayed logout cannot clear a subsequent login. Changing a server password signs the user out because the server revokes the old sessions.

## Commands

```sh
npm ci
npx expo start --clear
npm run check
npm test
npm run build:all
```

The phone needs an Expo Go client compatible with SDK 58 and a reachable API host. `localhost` on a phone refers to the phone. Backend secrets belong only in backend/.env.
