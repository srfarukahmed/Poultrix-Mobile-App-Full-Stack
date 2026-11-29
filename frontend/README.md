# Poultrix frontend

React Native, TypeScript and Expo SDK 58. The Express API is in the sibling `../backend/` folder.

```sh
npm ci
npx expo start --clear
```

The private `.env` uses API mode at `http://192.168.0.244:5000/api/v1`. Keep the phone and PC on the same Wi-Fi. Run the backend in another terminal. Never put MongoDB credentials or server secrets in this folder.

For a standalone offline demonstration, set `EXPO_PUBLIC_DATA_MODE=demo` and restart Expo. Demo records are samples; they are not the official market feed.

## Verify

```sh
npm run check:all
npm test
npm run build:all
```

`backend:dev`, `backend:build` and `backend:test` use the sibling backend folder. Browser UI tests use an explicit demo fixture; live API tests use an isolated Express/MongoDB fixture. See [full setup and market-price details](../README.md), [review results](../VERIFICATION.md), [API contract](docs/BACKEND_CONTRACT.md) and [backend instructions](../backend/README.md).
