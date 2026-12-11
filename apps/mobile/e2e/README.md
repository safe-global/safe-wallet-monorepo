# E2E Tests

The E2E tests are written for [Maestro](https://docs.maestro.dev). Naming and selector rules: [../docs/e2e-tests-guidelines.md](../docs/e2e-tests-guidelines.md).

## Quick Start

Build the app with the e2e bundle, which includes the `.e2e.ts|.e2e.tsx` files that mock services:

```bash
yarn workspace @safe-global/mobile e2e:metro-ios      # or e2e:metro-android
```

Then, in a second terminal, from `apps/mobile/e2e`:

```bash
# Run all tests (same as `yarn workspace @safe-global/mobile e2e:run`)
maestro test .

# Run smoke tests (fast validation)
maestro test --include-tags smoke tests/

# Run one suite, or one feature tag
maestro test tests/transactions/pending/__suite__.yml
maestro test --include-tags cow-protocol tests/

# Run single test
maestro test tests/transactions/pending/send-transaction.yml
```

Tag a critical-path test `smoke`. To write a test interactively, run `maestro studio` and export the YAML to `tests/`.

In CI the tests run nightly, and on a pull request that has the `mobile-e2e-test` label.

### Environment variables for Maestro

| Variable           | Description                                                          | iOS (production)            | iOS (dev)                       | Android (production)    | Android (dev)               |
| ------------------ | -------------------------------------------------------------------- | --------------------------- | ------------------------------- | ----------------------- | --------------------------- |
| `APP_ID`           | Bundle / package identifier of the installed app                     | `global.safe.mobileapp.ios` | `global.safe.mobileapp.ios.dev` | `global.safe.mobileapp` | `global.safe.mobileapp.dev` |
| `IS_DEV_MODE`      | Set to `"true"` to dismiss dev-only dialogs on start                 | `false` (default)           | `true`                          | `false` (default)       | `true`                      |
| `SKIP_CLEAN_START` | Set to `"true"` to preserve app state between tests (used in suites) | `false` (default)           |

- When `APP_ID` is not set, `utils/setup/app-start.yml` uses the production bundle ID of the platform. For an app built with `APP_VARIANT=development`, pass the dev bundle ID, or Maestro hangs at the "Launch app" step.
- Maestro Studio does not read the defaults in `app-start.yml`: pass every variable explicitly.

### Biometric enrollment (required for signer-import tests)

The signer-import flows (`tests/onboarding/import-signer*.yml`) go through the
biometrics opt-in screen. Without biometrics enrolled, tapping "Enable
biometrics" hits a dead-end "Set up biometrics" alert. CI enrolls biometrics
automatically (see the `notifyutil` enrollment step in
`apps/mobile/.eas/build/build-and-maestro-test.yml`); for local runs, run that
same enrollment command once per booted simulator. It resets when the simulator
is erased or cold-booted, so re-run it after that.

### Environment variables for local runs

The `e2e:metro` and `e2e:metro-ios` scripts set `NODE_ENV=test`. In test mode,
Expo loads `.env.test.local` and `.env`, but not `.env.local`, so the e2e bundle
gets none of the `EXPO_PUBLIC_*` values from `.env.local`. To use the same values
as a normal dev build, link the file once and restart Metro:

```bash
cd apps/mobile && ln -s .env.local .env.test.local
```

CI does not use these files: EAS sets the values as environment variables.

### Running against a dev build

For fast iteration, run the tests against a dev build. Metro serves the e2e
bundle, so changes to JS or to test files need no new native build:

```bash
yarn workspace @safe-global/mobile e2e:metro
cd apps/mobile && maestro test --env IS_DEV_MODE=true --env APP_ID=global.safe.mobileapp.ios.dev e2e
```

The e2e bundle hides the dev menu "Tools" button; it stays hidden for that app
until you reinstall it or clear its data.
