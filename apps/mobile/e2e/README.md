# E2E Tests

The E2E tests are written for [Maestro](https://docs.maestro.dev)

## Recommended setup for writing tests

Use Cursor together with Meastro Studio.
In Cursor attach the maestro docs, screenshots, any source file or test file that would be of
help for the model to write the tests. Guide the AI - tell it what test you want to write,
how it should be structured, point it to a similar test, give it the screenshots, tell it
which steps follows after which, tell it if it needs to do something like scroll in the test.
With this the test should be 99% correct. You run it in Maestro and make small modifications.

## Quick Start

```bash
# Run all tests
maestro test .

# Run smoke tests (fast validation)
maestro test --include-tags smoke tests/

# Run pending transaction suite
maestro test tests/transactions/pending/__suite__.yml

# Run single test
maestro test tests/transactions/pending/send-transaction.yml
```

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

When the dev launcher shows, `utils/setup/app-start.yml` opens the Metro server
through a dev-client link that skips the dev menu introduction. The e2e bundle
hides the dev menu "Tools" button; it stays hidden for that app until you
reinstall it or clear its data.

## Structure

```
e2e/
├── tests/                          # All runnable tests
│   ├── onboarding/
│   ├── assets/
│   ├── transactions/
│   │   ├── pending/__suite__.yml   # Suite for fast execution
│   │   └── history/__suite__.yml
│   └── settings/
└── utils/                          # Reusable utilities (not run standalone)
    ├── setup/
    ├── assertions/
    └── components/
```

## Tags

- `smoke` - Critical path tests (run on every PR)
- `onboarding`, `assets`, `transactions`, `settings` - Feature categories
- `pending`, `history` - Transaction subcategories

## Test Modes

### Development (Fast Iteration)

```bash
maestro test tests/transactions/pending/send-transaction.yml
```

### PR Validation (Smoke Tests)

```bash
maestro test --include-tags smoke tests/
```

### Feature Testing

```bash
maestro test --include-tags pending tests/
maestro test --include-tags cow-protocol tests/
```

### Full Run (Nightly)

```bash
maestro test tests/transactions/pending/__suite__.yml
maestro test tests/transactions/history/__suite__.yml
maestro test tests/onboarding/__suite__.yml
maestro test tests/assets/__suite__.yml
```
