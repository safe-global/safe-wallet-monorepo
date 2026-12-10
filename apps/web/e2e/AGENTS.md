# Playwright E2E Guidelines

All new web E2E tests are written here. A Playwright test is only for behaviour that needs a real browser or several real services together; everything else goes in Jest ([Choose the test level](../docs/TESTING.md#choose-the-test-level)). Write it by the [Clean tests](../../../docs/ai/testing-conventions.md#clean-tests) rules.

**Before writing any test, answer the 4 questions in [docs/AI_TEST_OUTPUT_FORMAT.md](docs/AI_TEST_OUTPUT_FORMAT.md).** How to write a journey, page objects, waits and debugging: [docs/README.md](docs/README.md).

## Layout

- `tests/e2e/` — journeys: each test acts in the UI and checks the result in CGW and on chain (`src/chain/`). A test that changes an existing Safe seeds it with `seedSafe(journey, …)` from `src/seed/`
- `tests/{regression,smoke}/` — specs that read the Safes their scenarios prepare as `safes.<name>`, and the owners `alice`, `bob`, `carol` and `dave` from the `owners` fixture
- Every spec is registered in `environment/playwright-specs.mjs` and runs on the isolated stack; its `flags` name the feature flags whose feature it covers. The stack turns them on for that spec when its [flag mode](docs/ISOLATED_ENVIRONMENT.md#feature-flags) has them off, so list every flag the spec needs on. A release does not: it skips a spec whose flags stay off after the release
- `src/pages/` — page objects · `src/fixtures/` — fixtures · `src/data/` — test data · `src/api/` — API helpers

## Commands

`yarn workspace @safe-global/web e2e:env playwright` runs the registered specs against the isolated stack; `SAFE_E2E_SPECS=<file name>` selects some. Setup: [docs/ISOLATED_ENVIRONMENT.md](docs/ISOLATED_ENVIRONMENT.md).

CI: every registered spec runs on the isolated stack on **every PR that changes the wallet, the Transaction Builder, Drain Account, shared packages, dependencies or the workflow** (`web-isolated-e2e-backend.yml`, see below). Playwright runs only on the isolated stack.

## Isolated backend

`environment/run.mjs` launches the checked-in Anvil backend and the registered Playwright specs (`e2e:env playwright`), with data from the scenarios in `environment/scenarios/`. Run helper tests with `yarn workspace @safe-global/web e2e:env:test`: Node's test runner runs `environment/*.test.mjs`, `src/**/*.test.mjs` (unit tests of the Playwright helpers, such as `src/data/credentials.test.mjs`) and the mock tests. Preserve the fork hash, TXS indexing floor and CGW-visible scenario preconditions. Provider credentials must never reach the wallet or Playwright processes.

`web-isolated-e2e-backend.yml` builds the wallet before backend startup and runs the Playwright specs in shards, each on its own backend, on the same ARM runner type. Pull requests and pushes to `dev` run against the service versions on staging, and release pull requests against production, so a red run can come from a backend deploy, not from the pull request; the run summary lists the images. Pull requests and release branches seed the forks with the flags that production serves, and pushes to `dev` with every flag on, so a flag-off path breaks a pull request and a flag-on path breaks the merge to `dev`. A release branch, and a pull request that releases a flag, run again with the flags that `remote-config.json` releases. Require the `Isolated E2E result` job, not a shard, in branch protection. A pull request that changes a flag to `"enabled": true` in `apps/web/config/remote-config.json` also gets a `burnin` entry, which runs the specs whose `flags` name it 5 times (`environment/flag-release.mjs`), and a "Flag release checklist" comment. The backend action leaves containers running; the workflow must always attempt cleanup after tests. Native dependency and build caches include runner architecture. Chromium comes from the installed Playwright version. See [local setup](docs/ISOLATED_ENVIRONMENT.md) and [backend guidance](environment/infra/AGENTS.md).
