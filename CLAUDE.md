@AGENTS.md

## This project

Personal subscription tracker. The plan (scope, phases, decisions) lives in the project's plan doc:
https://claude.ai/code/artifact/6fbf2d2f-57c7-4227-8499-3395db7bae82

- Target iPhone first; keep Android working but don't polish it yet.
- Local-first: data stays on the device (SQLite planned), no backend.
- UI text is English for now; keep strings easy to translate later.
- Every change goes through a pull request; run `npm run lint`, `npm run typecheck`, `npm run format:check` and `npm test` before pushing.

## Cloud sessions

`npx expo install` and `expo export` call Expo's API, which may be blocked by the network proxy. Set `EXPO_OFFLINE=1` to resolve versions from the bundled SDK map instead.
