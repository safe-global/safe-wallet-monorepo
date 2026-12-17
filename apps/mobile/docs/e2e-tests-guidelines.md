# E2E Testing Guidelines for React Native

How to run the tests: [../e2e/README.md](../e2e/README.md).

## TestID naming

- **Format:** kebab-case with a suffix for the element type: `continue-button`, `home-tab`, `address-input`, `settings-screen`.
- **Uniqueness:** a testID must be unique on its screen, not across the app.
- **Exception — TestCtrls triggers:** the hidden buttons in
  [`TestCtrls.e2e.tsx`](../src/tests/e2e-maestro/components/TestCtrls.e2e.tsx)
  that seed Redux state for a scenario use the `e2e<PascalCase>` form
  (e.g. `e2eConnectSignerOwner`, `e2eWcGateReconnect`). They exist only in e2e builds.

## Selectors

- Select elements by testID. Use an accessibility label only when no testID is available.
- Do not use dynamic selectors or indexes: they make tests flaky.

## Platforms

Write tests to run on iOS and Android. Android runs are more flaky, so make iOS pass first.
