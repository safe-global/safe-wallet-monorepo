# Playwright E2E Guidelines

All new web E2E tests are written here. A Playwright test is only for behaviour that needs a real browser or several real services together; everything else goes in Vitest ([Choose the test level](../docs/TESTING.md#choose-the-test-level)). Write it by the [Clean tests](../../../docs/ai/testing-conventions.md#clean-tests) rules.

**Before writing any test, answer the 4 questions in [docs/AI_TEST_OUTPUT_FORMAT.md](docs/AI_TEST_OUTPUT_FORMAT.md).** How to write a journey, page objects, waits and debugging: [docs/README.md](docs/README.md).

## Layout

- `tests/e2e/` — journeys: each test acts in the UI and checks the result in CGW and on chain (`src/chain/`). A test that changes an existing Safe seeds it with `seedSafe(journey, …)` from `src/seed/`
- `tests/{regression,smoke}/` — specs that read the Safes their scenarios prepare as `safes.<name>`, and the owners `alice`, `bob`, `carol` and `dave` from the `owners` fixture
- Every spec is registered in `environment/playwright-specs.mjs` and runs on the isolated stack; its `flags` name the feature flags whose feature it covers. The stack turns them on for that spec when its [flag mode](docs/ISOLATED_ENVIRONMENT.md#feature-flags) has them off, so list every flag the spec needs on. A release does not: it skips a spec whose flags stay off after the release
- `src/pages/` — page objects · `src/fixtures/` — fixtures · `src/data/` — test data · `src/api/` — API helpers

## Commands

`yarn workspace @safe-global/web e2e:env playwright` runs the registered specs against the isolated stack; `SAFE_E2E_SPECS=<file name>` selects some. Setup: [docs/ISOLATED_ENVIRONMENT.md](docs/ISOLATED_ENVIRONMENT.md).

After a change to `environment/`, a scenario or a Playwright helper, run `yarn workspace @safe-global/web e2e:env:test`.

## Isolated backend

- Preserve the fork hash, the TXS indexing floor and the CGW-visible scenario preconditions.
- Provider credentials must never reach the wallet or Playwright processes.
- Backend rules: [environment/infra/AGENTS.md](environment/infra/AGENTS.md).

## CI

`web-isolated-e2e-backend.yml` runs every registered spec on each PR that changes the wallet, the Transaction Builder, Drain Account, shared packages, dependencies or the workflow. On other PRs the `Isolated E2E result` job passes without a run.

- Require the `Isolated E2E result` job, not a shard, in branch protection.
- PRs and pushes to `dev` run against the service versions on staging, release PRs against production. A red run can come from a backend deploy, not from the PR; the run summary lists the images.
- PRs and release branches seed the forks with the flags that production serves; pushes to `dev` seed every flag on. So a flag-off path breaks a PR and a flag-on path breaks the merge to `dev`.
- A release branch, and a PR that releases a flag, run again with the flags that `remote-config.json` releases.
- A PR that changes a flag to `"enabled": true` in `apps/web/config/remote-config.json` also gets a `burnin` entry, which runs the specs whose `flags` name it 5 times, and a "Flag release checklist" comment.
- Secrets, fork PRs and manual runs: [docs/ISOLATED_ENVIRONMENT.md](docs/ISOLATED_ENVIRONMENT.md#ci).
