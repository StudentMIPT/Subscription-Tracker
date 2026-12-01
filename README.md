# Subscription Tracker

[![CI](https://github.com/StudentMIPT/Subscription-Tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/StudentMIPT/Subscription-Tracker/actions/workflows/ci.yml)

A local-first iPhone app (Android works too) for keeping track of subscriptions and recurring bills: what you pay, when the next charge comes, and where the money actually goes.

Built with Expo, React Native and TypeScript. There is no backend and no account: all data lives in SQLite on the phone.

<p align="center">
  <img src="docs/screenshots/list.png" width="260" alt="Subscriptions grouped by category with monthly totals" />
  <img src="docs/screenshots/calendar.png" width="260" alt="Payment calendar showing paid and upcoming charges" />
  <img src="docs/screenshots/analytics.png" width="260" alt="Spending per month by category, with planned months ahead" />
</p>

## Features

- **Subscriptions and bills.** Plans, trials, pauses and cancellations with a full change history; bills with a different amount every month; a payment log per subscription.
- **Multi-currency.** Any currency per subscription, totals in your base currency, daily exchange rates with a dated history so past payments keep their real value.
- **Reminders.** Local notifications before each charge and before a trial ends, up to three per charge, an optional note, and reminders that repeat until you tap Done.
- **List and calendar.** Search, filters, grouping and sort order on the list; a month calendar showing what is paid and what is still due.
- **Analytics.** Spending per month (when paid or spread over months), planned months ahead, grouping by category, payment method, card country or currency, one filter for the whole screen, and custom charts made with a guided builder.
- **Customisable.** Two-level categories, saved payment methods, icons and colours, reminder style per subscription, the phone's date and number format.
- **Your data stays yours.** CSV import and export, and a full JSON backup and restore.

## Tech stack

- [Expo](https://expo.dev) SDK 58, React Native, TypeScript, Expo Router (file-based navigation)
- `expo-sqlite` with schema migrations for storage
- `expo-notifications` for local reminders
- `react-native-gifted-charts` for charts
- Jest and React Native Testing Library for tests
- ESLint, Prettier and GitHub Actions CI (lint, typecheck, format, tests, and an iOS bundle build on every pull request)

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

## Project layout

- `src/app/` — screens (Expo Router: every file is a route)
- `src/components/` — shared UI components
- `src/db/` — local SQLite database: schema migrations and queries
- `src/lib/` — pure logic (dates, money, currencies, reminders, analytics, CSV, backup), unit-tested
- `src/notifications/` — scheduling reminders on the phone
- `src/backup/` — reading and writing backup files
- `src/i18n/en.ts` — every UI string in one place, ready for translation
- `src/constants/`, `src/hooks/` — theme, currencies, known services and shared hooks
