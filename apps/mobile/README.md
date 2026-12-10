# Safe{Mobile} app 📱

The Safe mobile app, workspace `@safe-global/mobile` of the monorepo. Run its scripts from the monorepo root with `yarn workspace @safe-global/mobile <script>`, or from `apps/mobile` with `yarn <script>`.

## Prerequisites

In addition to the monorepo prerequisites:

- The Expo CLI and the iOS/Android development tools: follow the [Expo documentation](https://docs.expo.dev/get-started/set-up-your-environment/).
- [Maestro](https://maestro.mobile.dev/), to run the E2E tests.

## Running the app

1. Run `yarn install` in the root of the monorepo.
2. Copy `.env.example` to `.env.local` and set the values. With access to the EAS project, `eas env:pull` writes `.env.local` for you.
3. Place `google-services.json` and `GoogleService-Info.plist` in `apps/mobile`.
4. Start the app:

```bash
yarn workspace @safe-global/mobile start:ios
yarn workspace @safe-global/mobile start:android
```

### Devtools

The app supports the Redux, RTK Query and React DevTools. Press `Shift + M` in the terminal where the Expo server runs, then select a tool.

## Storybook

```bash
yarn workspace @safe-global/mobile storybook:web
yarn workspace @safe-global/mobile storybook:[ios|android]
```

On a device, press `i` (iOS) or `a` (Android) to view the stories.

## Tests

- Unit tests: `yarn workspace @safe-global/mobile test`. `test:coverage` writes the report to `coverage/index.html`.
- E2E tests (Maestro): see [e2e/README.md](e2e/README.md).
