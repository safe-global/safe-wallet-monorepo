# Isolated E2E

The Playwright specs registered in `e2e/environment/playwright-specs.mjs` run against a local Anvil Sepolia fork and Safe backend services. How to write a spec: [README.md](README.md). Backend rules: [infra/AGENTS.md](../environment/infra/AGENTS.md).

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

- `SAFE_E2E_SPECS` filters by file name.
- `SAFE_E2E_WEB_URL` overrides the wallet URL (default `http://localhost:3080`).
- `SAFE_E2E_WORKERS` sets the worker count (default 2).
- The stack, three forks and Playwright need about 6 GB of Docker memory.

## Specs

- Register every spec by its path under `e2e/tests` in `playwright-specs.mjs`. Only registered specs run.
  - `scenarios`: the scenario functions to run, in order. They run once per spec file and worker.
  - `chains`: the forks besides Sepolia that the spec needs (`[1, 137]` for Ethereum and Polygon).
  - `devices`: `ledger` or `trezor`.
  - `flags`: every feature flag the spec needs on.
  - A spec that needs no backend data gets `{}`.
- Two scenarios of one spec cannot return the same Safe name.
- Run `yarn workspace @safe-global/web e2e:env:test` after a change to the registry or a scenario. It fails for an unregistered spec, a scenario that does not declare its Safes, a `safes.<name>` that none of the spec's scenarios returns, and a scenario function that no spec names.
- Spec files run in parallel workers on one stack. Give owners their ETH with `anvil_setBalance`, never from a shared account.
- `e2e/walletconnect.spec.ts` pairs through the hosted WalletConnect relay. Set `NEXT_PUBLIC_WC_PROJECT_ID` for both `e2e:env build` and `e2e:env playwright`: the wallet and the dApp must use the same project ID.
- The specs in `tests/regression/auth0/` start signed in with `signInWithEmail` (`e2e/src/fixtures/email-session.ts`); only `email-sign-in.spec.ts` signs in through the UI.
- A spec that fakes a session with `page.route` must mock every session-scoped call the page makes. One real call returns the gateway's 403, and the app then re-checks the session.
- To resolve an ENS name to a generated owner, set the records on the fork with `setEnsName`.

## Cleanup

Stop the wallet server, then remove the backend containers and volumes:

```sh
yarn workspace @safe-global/web e2e:env reset
```

After an Anvil crash, reset the whole stack: chain and backend state must stay consistent.

## Feature flags

`up` seeds each fork with the flags of one flag mode (`--flag-mode`, or `SAFE_E2E_FLAG_MODE`):

| Mode                 | Flags of each fork                                                                                   | CI uses it for                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `production`         | The flags that production serves to `WALLET_WEB` on the same chain (Ethereum, Sepolia, Polygon)      | Pull requests and release branches                                             |
| `production+pending` | `production` plus the flags that `remote-config.json` releases for that chain and production has off | The second run of a pull request that releases a flag, and of a release branch |
| `all` (default)      | The fixed list in `test-chain-features.json`                                                         | Every push to `dev`                                                            |

- In `production`, a spec meets a new feature in the state that production has: usually off.
- A `PER_CHAIN` flag with no `defaultChains` is on nowhere.
- To reproduce a pull request run locally, start the stack with `--flag-mode production`.
- Declare in `flags` every flag that a spec needs on. In CI, the spec then runs on its own stack with that flag added. Locally, add the flag with `SAFE_E2E_EXTRA_FLAGS`.

## CI

The rules of `.github/workflows/web-isolated-e2e-backend.yml` are in [e2e/AGENTS.md](../AGENTS.md#ci).

- The jobs need the `SEPOLIA_FORK_RPC_URL`, `FORK_RPC_URL_MAINNET` and `FORK_RPC_URL_POLYGON` secrets.
- A fork pull request that changes code the specs cover fails the plan job, because forks get no secrets. Push the branch to this repository instead.
- Dispatch the workflow manually to filter the specs (`specs`, the same patterns as `SAFE_E2E_SPECS`), to set the shard count or to choose the flag modes (`flag-mode`; `production,production+pending` runs both, as a release does). A filter that matches no registered spec fails the plan job.

## Seeded data

- History that predates the fork block cannot be indexed. Seed the history a spec needs after the fork block.
- To get a staging static Safe on the fork, add its state to `scenarios/staging-safes.mjs` and deploy it with `rebuildStagingSafes`. Staging owners that sign in tests map to the fresh owners.

## Adding a scenario

1. Register the spec in `playwright-specs.mjs`, as described above.
2. Write the scenario as `export async function prepare<Name>Scenario(env, owners)` in a module under `e2e/environment/scenarios/` and import that module in `scenarios/index.mjs`. It returns `{ safes: { <name>: 'sep:0x…' } }`, one name per Safe that says what the Safe is for, and declares those names in `scenarioSafes` in `scenarios/index.mjs`.
3. Build data with the shared modules in `scenarios/`. Write queued data through CGW (`gateway.mjs`), never to the Transaction Service: the Queue Service holds it. Wait with `indexing.mjs` (`waitUntil`, `waitForQueued`) until CGW serves the data.
4. Run `yarn workspace @safe-global/web e2e:env:test`.

## Extra services and chains

- `relay-api`: production lists `PAY_FROM_SAFE` on no chain and has no relayer on most. A spec that needs such a chain narrows the options for its page with `offerGasPaymentOptions` (`e2e/src/api/chain-config.ts`).
- `billing-api`:
  - Every Workspace has the staging Business trial unless a scenario says otherwise.
  - Store a plan with `POST /billing/__test/customers/<space uuid>/subscriptions` (optional `plan` of `business` or `starter`, `status`, `metadata`, `currentPeriodEnd` in Unix seconds). `DELETE` on the same path leaves the Workspace without a plan, as every new Workspace is in production.
  - A Workspace that started a checkout gets no default trial: its checkout decides its plan.
- `auth0-mock`:
  - The code is always `123456`.
  - "Sign in without a second factor" makes the next sensitive action ask for a step-up. "Do not report the second factor" leaves `amr` out of a step-up, which the gateway must refuse.
  - The browser reaches the mock at `127.0.0.1:${AUTH0_MOCK_PORT:-8443}`. It needs a host mapping for `auth.safe-e2e.test` with that port.
- `ledger-emulator` and `trezor-emulator`: one device serves the stack. Run the specs of a device serially and keep them in one spec file.
- `trezor-emulator`:
  - Trezor Suite Web, which Trezor Connect 10 opens in a popup, finds the Bridge only on `127.0.0.1:21328`. A second stack on one host cannot run the Trezor specs, and a running Trezor Suite holds that port.
  - Suite checks that a Safe 5 is genuine, and an emulator always fails that check. `WalletPage.connectTrezor` turns the check off in Suite Web's device settings (`TrezorSuiteSettingsPage`) for the test's browser context only; real users keep the check.
  - Do not go back to the controller of the `trezor-user-env` image; `infra/scripts/trezor_emulator.py` replaces it. With that controller the review stops with "Communication with your connected device failed".
  - The image is about 2 GB to pull.
- A spec whose `chains` name chain 1 or 137, or whose `devices` name `ledger` or `trezor`, needs that fork or emulator. Start it with `scripts/test_env.py up --chain mainnet|polygon` or `up --device ledger|trezor`; `e2e:env playwright` prints the commands for what is missing.
- Fork cache:
  - `infra/fork-cache/` holds the committed fork-block state. Delete `infra/.anvil-cache` to start again from it.
  - To refresh the committed cache, download the `.anvil-cache` folders that a full CI run uploads with each shard, and merge them per chain with `node apps/web/e2e/environment/fork-cache.mjs <committed file> <cache that Anvil wrote through the proxy> [more caches]`.
  - All three forks usually share one provider key. Bursts of new accounts can exhaust its quota; the proxy's `GET /status` counts the requests that reached the provider.

## Safe Apps

The Transaction Builder specs need a production build of the monorepo builder on port 4000 and the simulation adapter on port 4003. Do not use the Vite dev server: it reloads the page while it optimizes dependencies, which breaks the first iframe load. From the monorepo root:

```sh
VITE_GATEWAY_URL=http://localhost:8000/cgw VITE_TENDERLY_SIMULATE_ENDPOINT_URL=http://localhost:4003/simulate \
  yarn workspace @safe-global/tx-builder exec vite build --config vite.config.ts
yarn workspace @safe-global/tx-builder exec vite preview --config vite.config.ts --host localhost --strictPort
node apps/web/e2e/environment/simulation.mjs
```

Run the last two in separate terminals.

The Drain Account spec needs a production build of `apps/drain-safe` on port 4001:

```sh
yarn workspace @safe-global/drain-safe exec vite build --config vite.config.ts
yarn workspace @safe-global/drain-safe exec vite preview --config vite.config.ts --host localhost --strictPort
```

- Start the simulation adapter after any `--chain` fork: it reads the fork RPCs from the stack manifest when it starts.
- The adapter answers the origins `localhost:4000`, `localhost:3080` and `localhost:8080` only.
- With `VITE_GATEWAY_URL`, the local CGW is the builder's only ABI source. A scenario must register the ABIs that its spec uses.
