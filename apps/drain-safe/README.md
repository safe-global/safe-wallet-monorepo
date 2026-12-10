# Drain Account

A Safe App that transfers all, or a selection, of a Safe's assets to one recipient in a single batch transaction.

## Development

```bash
# From the monorepo root
yarn install
yarn workspace @safe-global/drain-safe dev
```

The app runs at `http://localhost:4001`. Open it inside a local Safe{Wallet} as a custom Safe App: `/apps/open?safe=<prefix>:<address>&appUrl=http://localhost:4001`.

The `build`, `test`, `lint` and `type-check` scripts have the usual names. Releases: [docs/release-procedure.md](docs/release-procedure.md).
