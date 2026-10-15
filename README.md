# Subscription Tracker

A personal iPhone app (Android later) to track subscriptions, get reminded before charges, and see where the money goes.

Built with Expo (React Native + TypeScript). All data stays on the phone.

## Run it on your iPhone

1. Install [Expo Go](https://apps.apple.com/app/expo-go/id982107779) from the App Store.
2. On your computer (Node.js 22+):

   ```bash
   npm install
   npm start
   ```

3. Scan the QR code from the terminal with the iPhone camera. Phone and computer must be on the same Wi-Fi; if they aren't, use `npx expo start --tunnel`.

## Checks

```bash
npm run lint
npm run typecheck
npm run format:check
npm test
```

CI runs the same checks plus an iOS bundle build on every pull request.

## Project layout

- `src/app/` — screens (Expo Router: every file is a route)
- `src/components/` — shared UI components
- `src/db/` — local SQLite database: schema migrations and queries
- `src/lib/` — pure logic (dates, money, sorting), unit-tested
- `src/i18n/en.ts` — every UI string, ready for a translation
- `src/constants/`, `src/hooks/` — theme, base currency and helpers
