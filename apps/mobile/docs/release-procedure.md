# Releasing to Production

1. Create a branch from `dev` called `mobile-release/vX.Y.Z`, where `X.Y.Z` is the version of the release. CI builds the app and submits it to the internal distribution lanes of the App Store and the Google Play Store.
2. QA tests the release.
3. After QA approval, promote the build to the production lane.

# Dev builds

`mobile-dev-release.yml` builds the app and pushes it to the internal distribution lanes on every push to `dev` that changes `apps/mobile`, `packages/` or `expo-plugins/`. On a pull request it builds only when the PR has the `mobile-dev-release` label.

## Triggering Maestro E2E tests

`mobile-e2e.yml` runs the Maestro tests nightly. On a pull request that changes `apps/mobile`, `packages/` or `expo-plugins/` it runs only when the PR has the `mobile-e2e-test` label.
