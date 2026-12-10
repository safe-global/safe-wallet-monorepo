# Transaction Builder

A Safe App that allows users to compose custom contract interactions and batch them into a single transaction. It runs in an iframe inside Safe{Wallet}.

## Development

```bash
# From monorepo root
yarn install
yarn workspace @safe-global/tx-builder dev
```

The app is available at `http://localhost:4000`. The `build`, `test`, `lint` and `type-check` scripts have the usual names.

## Environment Variables

| Variable                              | Description                                                       |
| ------------------------------------- | ----------------------------------------------------------------- |
| `VITE_TENDERLY_SIMULATE_ENDPOINT_URL` | Tenderly API endpoint                                             |
| `VITE_TENDERLY_PROJECT_NAME`          | Tenderly project name                                             |
| `VITE_TENDERLY_ORG_NAME`              | Tenderly organization                                             |
| `VITE_GATEWAY_URL`                    | One Client Gateway for every gateway request (isolated E2E stack) |

## Deployment

Environments and the production release: [docs/release-procedure.md](docs/release-procedure.md).

## License

See [LICENSE](../../LICENSE) in the monorepo root.
