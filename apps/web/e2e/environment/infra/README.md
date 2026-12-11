# Isolated Safe backend

Docker Compose stack of the Safe backend services against a pinned Anvil Sepolia fork. Rules for changes: [AGENTS.md](AGENTS.md). Wallet build and Playwright: [ISOLATED_ENVIRONMENT.md](../../docs/ISOLATED_ENVIRONMENT.md).

Queued transactions, confirmations, deletions, messages and v3 delegates live only in the Queue Service; executed history comes from TXS.

## Requirements

- Docker with Compose v2 and Buildx, and an ARM64 host. CGW images are ARM64-only.
- Python 3.9 or later for `scripts/test_env.py`. The mocks in `mocks/` are TypeScript and run in the pinned Node image, so the host needs no Node.
- A Sepolia RPC endpoint with archive access at the block pinned in `test-images.env`.
- Read access to the private Queue Service image: `docker login ghcr.io` with a GitHub token that has `read:packages` and SSO for `safe-global`.

## Local setup

This environment uses public test credentials and Anvil accounts. Keep it private and never fund these accounts on a real network.

Run these commands from this directory:

```sh
cp .env.test.sample .env.test
```

Set `SEPOLIA_FORK_RPC_URL` in `.env.test` to the complete Sepolia RPC URL, including its API key. Then run:

```sh
python3 -m unittest discover -s tests
python3 scripts/test_env.py up
python3 scripts/test_env.py test
python3 scripts/test_env.py smoke
```

Default endpoints:

| Service | URL                                             |
| ------- | ----------------------------------------------- |
| Anvil   | `http://localhost:8545`                         |
| CGW     | `http://localhost:8000/cgw`                     |
| TXS     | `http://localhost:8000/txs/api`                 |
| Decoder | `http://localhost:8000/decoder`                 |
| Billing | `http://localhost:8000/billing`                 |
| Auth0   | `https://auth.safe-e2e.test` (`127.0.0.1:8443`) |
| Ledger  | `http://localhost:9555` (Speculos API)          |
| Trezor  | `http://localhost:9556` (debug interface)       |

- `python3 scripts/test_env.py status` lists the containers.
- `python3 scripts/test_env.py logs [service...] [--tail N|all]` prints the logs with every fork provider URL redacted.
- `python3 scripts/test_env.py reset` removes the project's containers and volumes. Reset before starting a new fork, so the backend databases stay consistent with chain state.
- `status`, `down` and `reset` work without a provider URL.

Check the mocks with `yarn workspace @safe-global/web e2e:env:test`, which type-checks `mocks/` and runs its tests.

The CoW API mock answers as `partners.cow.fi` and `api.cow.fi`. It answers unrecorded requests with 404 (`COW_API_OFFLINE: 'true'` in Compose). Set it to `false` to forward them to the real `api.cow.fi` while capturing new recordings.

## Configuration

`test-images.env` pins the infrastructure images, chain IDs and fork blocks. The ignored `.env.test` overrides it; exported environment variables override both.

`up` does not use pins for CGW, the Config Service, the Transaction Service, the Queue Service, the Decoder and the Events Service. It resolves the versions that staging (default) or production runs and writes them to `.test-runs/<project>.images.env`; later commands of the project use that file until `reset`.

- Print the images without starting anything: `python3 scripts/test_env.py versions [--backend production]`.
- To test one service at another version, export its variable (`CGW_IMAGE`, `CFG_IMAGE`, `TXS_IMAGE`, `QUEUE_IMAGE`, `DECODER_IMAGE` or `EVENTS_IMAGE`) before `up`.
- The Transaction Service and Queue Service have no image tag per commit on staging, so `up` uses the current `staging` image and warns when its `BUILD_COMMIT` differs from the build that staging reports. When one of them moves to `main-<sha7>` tags, set `main_sha_tags=True` on its entry in `scripts/backend_versions.py`.
- The Events Service version comes from its [GitHub deployments](https://github.com/safe-global/safe-events-service/deployments). A production deployment from a manual redeploy records no release tag; `up` then stops, and `EVENTS_IMAGE` selects the image. Set `GITHUB_TOKEN` when the unauthenticated GitHub rate limit runs out.

`up` also seeds the forks with the flags of a [flag mode](../../docs/ISOLATED_ENVIRONMENT.md#feature-flags). Print what `production` reads with `python3 scripts/production_flags.py`.

| Variable               | Purpose                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------- |
| `SEPOLIA_FORK_RPC_URL` | Required Sepolia archive RPC URL                                                      |
| `SAFE_E2E_BACKEND`     | `staging` (default) or `production`: the deployment whose service versions `up` uses  |
| `SAFE_E2E_PROJECT`     | Exported project name; defaults to `safe-e2e-local` and must start with `safe-e2e-`   |
| `SAFE_E2E_FLAG_MODE`   | `all` (default), `production` or `production+pending`: the fork flags of `up`         |
| `SAFE_E2E_FORK_FLAGS`  | The output of `production_flags.py`; CI sets it so that `up` does not read production |
| `SAFE_E2E_EXTRA_FLAGS` | Comma-separated flags that `up` adds to every fork, except in the `all` mode          |
| `RPC_PORT`             | Local Anvil port; defaults to `8545`                                                  |
| `REVERSE_PROXY_PORT`   | Local API port; defaults to `8000`                                                    |
| `AUTH0_MOCK_PORT`      | Local port of the Auth0 mock; defaults to `8443`                                      |
| `LEDGER_EMULATOR_PORT` | Local port of the Ledger emulator's API; defaults to `9555`                           |
| `TREZOR_EMULATOR_PORT` | Local port of the Trezor emulator's screen and button API; defaults to `9556`         |
| `TREZOR_BRIDGE_PORT`   | Local port of Trezor Bridge; defaults to `21328`, the only port Trezor Connect uses   |
| `FORK_RPC_URL_MAINNET` | Archive RPC URL for the optional mainnet profile                                      |
| `FORK_RPC_URL_POLYGON` | Archive RPC URL for the optional Polygon profile                                      |

After starting Sepolia, add an optional chain with `python3 scripts/test_env.py up --chain mainnet` or `--chain polygon`. Remove it with `reset --chain <name>`; other chains remain running.

The Ledger and Trezor emulators are optional too: start one with `python3 scripts/test_env.py up --device ledger` or `--device trezor`. `reset` removes the emulators with the rest of the stack.
