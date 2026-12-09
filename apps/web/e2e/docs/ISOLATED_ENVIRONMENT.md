# Isolated E2E

Runs the Playwright specs registered in `e2e/environment/playwright-specs.mjs` against a local Anvil Sepolia fork and Safe backend services. Scenario setup creates test owners, funded Safes, token balances and transactions through the SDK and local APIs. See `.github/workflows/web-isolated-e2e-backend.yml` for CI.

## Setup

Install the monorepo dependencies and follow the [backend requirements](../environment/infra/README.md). Copy `apps/web/e2e/environment/infra/.env.test.sample` to `.env.test` in the same directory and provide `SEPOLIA_FORK_RPC_URL`.

From the monorepo root:

```sh
yarn workspace @safe-global/web e2e:env:test
yarn workspace @safe-global/web e2e:env up
yarn workspace @safe-global/web e2e:env build
REVERSE_PROXY_UI_PORT=3080 yarn workspace @safe-global/web serve
```

In another terminal:

```sh
yarn workspace @safe-global/web e2e:env playwright
SAFE_E2E_SPECS=dashboard yarn workspace @safe-global/web e2e:env playwright
```

`SAFE_E2E_SPECS` filters by file name. `SAFE_E2E_WEB_URL` overrides the default wallet URL, `http://localhost:3080`. `SAFE_E2E_WORKERS` sets the worker count (default 2). The HTML report, JUnit report, traces and videos of failed tests go to `apps/web/e2e/environment/artifacts/playwright/`; each run clears them first. Open a trace with `yarn workspace @safe-global/web exec playwright show-trace <trace.zip>`.

## Specs

The specs run only on the isolated stack. `e2e/src/fixtures/spec-data.ts` runs the spec's scenarios once per spec file and worker with four fresh owners, Alice, Bob, Carol and Dave. The `owners` fixture returns them as ethers wallets, and the `safes` fixture returns the Safes that the scenarios deployed, by name: `safes.assets`, `safes.queue`. Reading a name that none of the spec's scenarios returns throws.

To add a spec, register its path under `e2e/tests` in `playwright-specs.mjs`: `scenarios` lists the scenario functions to run, in order. Each scenario returns `{ safes: { <name>: 'sep:0x…' } }` and declares those names in `scenarioSafes` in `scenarios/index.mjs`; two scenarios of one spec cannot return the same name. `chains` lists the forks besides Sepolia that the spec needs (`[1, 137]` for Ethereum and Polygon); every CI shard starts them, and a local run names the command that starts a missing fork. A spec that needs no backend data gets `{}`. Only registered specs run, and `e2e:env:test` fails for an unregistered spec, for a scenario that does not declare its Safes, and for a `safes.<name>` that none of the spec's scenarios returns. Spec files run in parallel workers on one stack: owners get their ETH from `anvil_setBalance`, not from a shared account. `e2e:env:test` also fails for a scenario function that no spec names.

The journeys in `e2e/tests/e2e/` act through the UI from seed to chain and register with `{}`. They import `test` from `e2e/src/fixtures/journey.fixture.ts`, which gives each test fresh owners and starts the browser connected as `Alice`. `journey.connectAs(owner)` connects another owner, who stays connected on every later navigation. Each test deploys its own Safe with `seedSafe(journey, { owners, threshold })`, which names its owners and puts the Safe's address in the test report, and seeds it with the other functions in `e2e/src/seed/` (on top of the scenario helpers). It then checks the result through CGW (`SafeApiClient`) and the fork (`e2e/src/chain/`), polling with `expect.poll`. They execute with the connected wallet, except the relay and Pay from Safe journeys.

`e2e/walletconnect.spec.ts` plays a dApp that connects to the wallet through the hosted WalletConnect relay, with `@walletconnect/sign-client` in the Playwright process (`e2e/src/api/walletconnect-dapp.ts`). Set `NEXT_PUBLIC_WC_PROJECT_ID` for both `e2e:env build` and `e2e:env playwright`: the wallet and the dApp use the same project ID.

The email sign-in and step-up specs in `tests/regression/auth0/` run against `auth0-mock`. `email-sign-in.spec.ts` signs in through the UI; every other spec starts signed in: `signInWithEmail` in `e2e/src/fixtures/email-session.ts` signs in through the gateway and the mock from Node, optionally without a second factor so the next sensitive action asks for a step-up, and gives the page the gateway's and the mock's session cookies. `createEmailSession` signs the same user in again with a second factor, so test data created through the gateway needs no step-up; `storeSubscription` stores a Workspace's plan and waits until the gateway has applied it. `e2e/src/fixtures/step-up.ts` answers the step-up in the popup that the wallet's dialog opens, and checks that the action completed on the same page without a reload, and `e2e/src/pages/auth0.page.ts` drives the mock's page. The local nginx returns the caller's origin and allows credentials, as the hosted gateway does, so the browser keeps the session cookie on gateway calls; specs that fake a session with `page.route` must mock every session-scoped call the page makes, or the gateway's 403 makes the app re-check the session.

## Cleanup

Stop the wallet server, then remove the backend containers and volumes:

```sh
yarn workspace @safe-global/web e2e:env reset
```

Reset the entire owned stack after an Anvil crash to keep chain and backend state consistent.

Specs that resolve ENS names against the generated owner use `setEnsName`, which sets the forward and reverse records on the fork by impersonating the name owner and the address.

## Feature flags

`up` seeds each fork with the flags of one flag mode (`--flag-mode`, or `SAFE_E2E_FLAG_MODE`):

| Mode                 | Flags of each fork                                                                                   | CI uses it for                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `production`         | The flags that production serves to `WALLET_WEB` on the same chain (Ethereum, Sepolia, Polygon)      | Pull requests and release branches                                             |
| `production+pending` | `production` plus the flags that `remote-config.json` releases for that chain and production has off | The second run of a pull request that releases a flag, and of a release branch |
| `all` (default)      | The fixed list in `test-chain-features.json`                                                         | Every push to `dev`                                                            |

`production` tests what users have now, so a spec meets a new feature in the state that production has: usually off. `all` tests the flags that go on later, on every page. A `PER_CHAIN` flag with no `defaultChains` is on nowhere. To reproduce a pull request run locally, start the stack with `--flag-mode production`.

`infra/scripts/production_flags.py` reads the production flags and keeps a few stack overrides with their reasons in `STACK_ON` and `STACK_OFF`. In CI, a spec that names in its `flags` a flag that the mode has off runs on its own stack with that flag added, so declare in `flags` every flag that a spec needs on. Locally, add such flags with `SAFE_E2E_EXTRA_FLAGS`.

## CI

`.github/workflows/web-isolated-e2e-backend.yml` builds the wallet and the Transaction Builder once and runs the Playwright specs. `node apps/web/e2e/environment/run.mjs plan` makes one job for each of `SAFE_E2E_SHARDS` shards (three on pull requests); each job has its own backend and runs its part of the specs with `playwright test --shard`. Playwright splits the shards by test count, not by duration. Each job starts its backend while the build runs and waits for the build before it starts Playwright. Every shard starts the forks that any registered spec needs, so the jobs need the `FORK_RPC_URL_MAINNET` and `FORK_RPC_URL_POLYGON` secrets next to `SEPOLIA_FORK_RPC_URL`. The workflow has no `paths` filter: the plan job reads the files of each pull request and runs every registered spec on each push only when the pull request changes the wallet, the Transaction Builder, shared packages, dependencies or this workflow and its actions. A fork pull request with such a change fails the plan job, because forks get no secrets for the backend; push the branch to this repository instead. Dispatch the workflow manually to filter the specs (`specs`, the same patterns as `SAFE_E2E_SPECS`), to set another shard count or to choose the flag modes (`flag-mode`; `production,production+pending` runs both, as a release does); a filter that matches no registered spec fails the plan job, and a shard that the filter leaves empty passes. The plan job chooses the [flag modes](#feature-flags), reads the production flags once and writes them and their drift from `remote-config.json` to the run summary; every shard seeds its forks with those flags. A release branch, and a pull request that releases a flag, run a second time, as the `next` jobs, when `remote-config.json` releases flags that production has off. Each group of specs that need the same extra flags gets its own `flags<n>` job. Each shard uploads its Playwright artifacts. The `Isolated E2E result` job fails when the plan fails or when a needed job does not pass, and passes when the pull request changes nothing that the specs cover. It is the check to require in branch protection.

## Seeded data

- Each spec file and each journey test gets four fresh owners: `alice`, `bob`, `carol` and `dave`. The wallet starts connected as Alice, and scenarios deploy and propose as Alice.
- `scenarios/staging-safes.mjs` holds the on-chain state of staging static Safes at the fork block: owners, threshold, nonce, balances, tokens and spending limits. `rebuildStagingSafes` deploys them, executing as impersonated owners where no key exists. Staging owners that sign in tests map to the fresh owners.
- History that predates the fork cannot be indexed. Seed the history a spec needs after the fork block.

## Adding a scenario

1. Register the spec in `playwright-specs.mjs`, as described above.
2. Write the scenario as `export async function prepare<Name>Scenario(env, owners)` in a module under `e2e/environment/scenarios/` and import that module in `scenarios/index.mjs`. It returns `{ safes: { <name>: 'sep:0x…' } }`, one name per Safe that says what the Safe is for, and declares those names in `scenarioSafes` in `scenarios/index.mjs`.
3. Build data with the shared modules: `safe.mjs` (`createSafe`, `openSafe`, `proposeTransaction`, `executeTransaction`), `gateway.mjs` for confirmations, messages and delegates (queued data goes through CGW to the Queue Service, never to the Transaction Service, which copies it from the Queue Service events within a few seconds), `staging.mjs` and `staging-safes.mjs` for staging snapshots, `chain.mjs` for fork primitives, and `indexing.mjs` (`waitUntil`, `waitForQueued`) to wait until CGW serves the data before the spec runs.
4. Run `yarn workspace @safe-global/web e2e:env:test`; it checks that every registered spec exists and that every scenario function serves a spec.

## Extra services and chains

- `cow-api` answers as `api.cow.fi` for the gateway with recorded orders and returns 404 for anything else (`COW_API_OFFLINE`); without that flag it forwards unknown requests to the real API, for recording. Scenarios register replayed settlements in it.
- `relay-api` stands in for the relay provider and executes relayed transactions on the fork, at the fork's gas price. The chain config offers `FREE_DAILY_LIMIT` relaying and sponsored Safe creation, `SUBSCRIPTION` relaying for Safes in a Workspace on a plan, and `PAY_FROM_SAFE`. Production lists `PAY_FROM_SAFE` on no chain and has no relayer on most, so a spec that needs such a chain narrows the options for its page with `offerGasPaymentOptions` (`e2e/src/api/chain-config.ts`).
- `fee-service` stands in for the fee service of Pay from Safe. It quotes a fixed fee with the wallet's fee collector as refund receiver, and lets every quoted transaction be relayed; the Safe then refunds the gas on execution. An ERC-20 gas token gets its own fixed price, in base units of the token. The Sepolia fork lists USDC as a gas token in the Config Service (`setup_test_chain.py`).
- `billing-api` stands in for the billing service, so `SAFE_PRO` is on as in production. Every Workspace has the staging Business trial, which the mock announces to the gateway with a signed webhook the first time the gateway reads it; the gateway then writes the Workspace's entitlements. Scenarios store a plan with `POST /billing/__test/customers/<space uuid>/subscriptions` (optional `plan` of `business` or `starter`, `status`, `metadata` and `currentPeriodEnd` in Unix seconds), which returns once the gateway has accepted the webhook. `DELETE` on the same path leaves a new Workspace without a plan, as every new Workspace is in production. The mock also serves the payment links (each plan paid, and as a trial for both sides of `ENTITLEMENTS_ENFORCEMENT_STARTS_AT`), the plan change and its preview, and a checkout that opens a local page at `/billing/checkout/<session>` in place of Stripe's. On that page **Start trial** stores the link's plan (a trial, or an active plan for a paid link) and returns with the session complete, and **Back** returns with the session still open; `GET /billing/api/v1/sessions/<session>` answers with the session. The billing portal is a local page at `/billing/portal/<session>`, where the session keeps the caller's return URL: **Add card** gives the Workspace's subscription a payment method, announces it, and returns to that URL. A Workspace that started a checkout gets no default trial, so its checkout decides its plan. The wallet build pins `NEXT_PUBLIC_CHECKOUT_RETURN_ORIGIN` to empty, so checkouts return to the local wallet, which the gateway accepts as a loopback redirect.
- `auth0-mock` answers as `auth.safe-e2e.test` for email sign-in and step-up, so the gateway runs with `FF_OIDC_AUTH` and `FF_MFA_STEP_UP`. Its `/authorize` page asks for the email (sign-in only) and a code, which is always `123456`; any other code shows an error, and Cancel returns Auth0's `access_denied` cancellation. "Sign in without a second factor" issues a token without `amr`, so the next sensitive action asks for a step-up; "Do not report the second factor" leaves `amr` out of a step-up, which the gateway must refuse. HTTP clients post the same form; `tests/txs/smoke.py` signs in and steps up this way. The browser reaches the mock at `127.0.0.1:${AUTH0_MOCK_PORT:-8443}`, which needs a host mapping for `auth.safe-e2e.test` with that port. `mock-keys` creates one self-signed certificate for `api.cow.fi` and `auth.safe-e2e.test`, which the gateway trusts, and the mock's token signing key. The isolated gateway raises the sign-in and Workspace-creation rate limits, which specs would otherwise reach.
- `ledger-emulator` is a Speculos Ledger Nano S Plus with the Ethereum app (`LEDGER_APP_URL`, checked against `LEDGER_APP_SHA256`), seeded with a public test mnemonic. The isolated wallet build gets `NEXT_PUBLIC_LEDGER_EMULATOR_URL` (`127.0.0.1:${LEDGER_EMULATOR_PORT:-9555}`), so the Ledger wallet talks to the emulator over HTTP instead of WebHID. `scenarios/ledger.mjs` deploys Safes owned by its first Ledger Live account, and `e2e/src/api/ledger-emulator.ts` presses the device buttons through the Speculos API: it turns on blind signing, which Safe transactions need, and walks each review to its approval screen. One device serves the stack, so Ledger specs run serially and only one spec file uses it.
- `trezor-emulator` is a Trezor Safe 5 emulator (`TREZOR_MODEL`, `TREZOR_FIRMWARE`) behind Trezor Bridge, from the `trezor-user-env` image, seeded with Trezor's public test mnemonic. `infra/scripts/trezor_emulator.py` starts both and serves the device's screen and Confirm button on `127.0.0.1:${TREZOR_EMULATOR_PORT:-9556}`, which the Playwright run gets as `TREZOR_EMULATOR_URL`. It replaces the image's controller, which pings the emulator's main interface before each command: the emulator then sends its next message to the controller instead of to the Bridge, and the review stops with "Communication with your connected device failed". The wallet needs no build setting: Trezor Connect 10 finds no Trezor Suite desktop and opens Trezor Suite Web on `suite.trezor.io` in a popup, which finds the Bridge on `127.0.0.1:21328`. So a second stack on one host cannot run the Trezor specs, and a running Trezor Suite holds that port. Chromium lets Suite Web reach the Bridge only with the `local-network-access` permission, which `WalletPage.connectTrezor` grants. Suite checks that a Safe 5 is genuine, and an emulator always fails that check, so `connectTrezor` first turns the check off in Suite Web's device settings (`TrezorSuiteSettingsPage`). The setting stays in the test's browser context, which the popup shares; real users keep the check. `TrezorConnectPopup` answers Suite Web's questions (analytics, a device used before, permissions, address export) until the popup closes, and `e2e/src/api/trezor-emulator.ts` presses Confirm on each review screen until the device returns home. `scenarios/trezor.mjs` deploys Safes owned by the first Trezor Live account, as `scenarios/ledger.mjs` does for the Ledger. One device serves the stack, so Trezor specs run serially and only one spec file uses it. The image holds the emulators of every Trezor model, about 2 GB to pull.
- Specs whose `chains` in `playwright-specs.mjs` name chain 1 or 137 need the mainnet or Polygon fork. Start them with `scripts/test_env.py up --chain mainnet` or `--chain polygon`.
- Specs whose `devices` in `playwright-specs.mjs` name `ledger` or `trezor` need that emulator, which a stack starts only with `scripts/test_env.py up --device ledger` or `--device trezor`. The command waits for the emulator's healthcheck and fails when the emulator does not become healthy. `e2e:env playwright` prints the start commands of every fork and emulator that the selected specs need and the stack does not run. In CI, `run.mjs needs` asks Playwright which specs its shard runs, and the shard starts only their forks and emulators.
- Each Anvil forks from a `fork-upstream` proxy that forwards to the secret RPC URL, so its fork cache has the same name for every provider and key. `infra/fork-cache/` holds the committed fork-block state; `test_env.py` copies it into `infra/.anvil-cache` before Anvil starts, and Anvil writes what it fetches on top when it stops. Delete `infra/.anvil-cache` to start again from the committed state.
- To refresh the committed cache, download the `.anvil-cache` folders that a full CI run uploads with each shard, and merge them per chain with `node apps/web/e2e/environment/fork-cache.mjs <committed file> <cache that Anvil wrote through the proxy> [more caches]`. The proxy's `GET /status` counts the requests that still reached the provider. All three forks usually share one provider key; bursts of new accounts can exhaust its quota.
- The stack, three forks and Playwright need about 6 GB of Docker memory.

## Safe Apps

The Transaction Builder specs need a production build of the monorepo builder on port 4000 and a simulation adapter on port 4003, which runs Tenderly-style simulations as Anvil `eth_call`s. The Vite dev server is not suitable: it reloads the page while optimizing dependencies, which breaks the first iframe load. From the monorepo root:

```sh
VITE_GATEWAY_URL=http://localhost:8000/cgw VITE_TENDERLY_SIMULATE_ENDPOINT_URL=http://localhost:4003/simulate \
  yarn workspace @safe-global/tx-builder exec vite build --config vite.config.ts
yarn workspace @safe-global/tx-builder exec vite preview --config vite.config.ts --host localhost --strictPort
node apps/web/e2e/environment/simulation.mjs
```

Run the last two in separate terminals.

The Drain Account spec needs a production build of `apps/drain-safe` on port 4001, which the local config service lists:

```sh
yarn workspace @safe-global/drain-safe exec vite build --config vite.config.ts
yarn workspace @safe-global/drain-safe exec vite preview --config vite.config.ts --host localhost --strictPort
```

The adapter also serves the wallet's Tenderly card: `e2e:env build` and the CI build point `NEXT_PUBLIC_TENDERLY_SIMULATE_ENDPOINT_URL` at it, with org `safe` and project `safe-apps` for the simulation link. It reads the fork RPCs from the stack manifest of `SAFE_E2E_PROJECT` (default `safe-e2e-local`) when it starts, so start it after any `--chain` fork, and routes each simulation to the fork of its `network_id`. It answers the origins `localhost:4000` (Transaction Builder), `localhost:3080` (local wallet) and `localhost:8080` (CI wallet) only.

`VITE_GATEWAY_URL` makes the local CGW serve all of the builder's gateway requests and its only ABI source; scenarios register the ABIs the specs use. The specs open the builder at `http://localhost:4000`, the URL the local config service lists.
