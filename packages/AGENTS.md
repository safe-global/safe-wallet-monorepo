# Shared Packages AI Contributor Guidelines

Guidance for shared libraries under `packages/` (`store`, `theme`, `utils`) consumed by both `apps/web/` and `apps/mobile/`. `views` is web only and has its own guide: [views/AGENTS.md](views/AGENTS.md). For monorepo-wide rules, see the root [AGENTS.md](../AGENTS.md).

## Verifying packages/ changes

`yarn verify:changed` / `verify:changed:web` **silently skip** files under `packages/`, so a green verify run says nothing about a packages/ change. Run the package's own checks instead:

```bash
yarn workspace @safe-global/<pkg> test|lint|type-check
```

To also cover dependents, run the root `yarn test`, `yarn lint` and `yarn type-check`, which run in every workspace. CI runs only the `utils` suite — `store` and `theme` tests run in **no** CI workflow, so the local run is their only gate.

## Cross-platform constraints

- Package code runs on both platforms — don't assume DOM globals or React Native primitives in package source.
- Env vars: web injects `NEXT_PUBLIC_*`, mobile `EXPO_PUBLIC_*` — check for both prefixes in package code.
- New dependencies must work under both bundlers (Next.js/Vite and Metro).

## Auto-generated files

- `packages/store/src/gateway/AUTO_GENERATED/` — generated from the committed `packages/store/scripts/api-schema/schema.json`.
  - Offline regen: `yarn workspace @safe-global/store generate-api && yarn workspace @safe-global/store write-schema-hash`
  - Validate sync without regenerating: `yarn workspace @safe-global/store check-sync`
  - `build:dev` first **re-fetches the schema from staging CGW over the network** and overwrites `schema.json` — needs network, clobbers a pinned schema.
- `packages/utils/src/types/contracts/` — typechain output; regenerate with `yarn workspace @safe-global/web generate-types` (also runs on `yarn install`).

CI fails if AUTO_GENERATED files don't match the schema.

## packages/store structure

Only `AUTO_GENERATED/` is generated. New hand-written RTK Query endpoints go in `src/gateway/` and new Redux slices in `src/slices/`. State changes must keep working for web and mobile.

## packages/theme

Edit `src/palettes/` / `src/tokens/` — always update light **and** dark palettes together — then:

```bash
yarn workspace @safe-global/theme type-check
yarn workspace @safe-global/web css-vars   # regenerates apps/web/src/styles/vars.css — never hand-edit that file
```

No barrel export — import from sub-paths (`@safe-global/theme/palettes`, `/tokens/spacing`, `/tokens/typography`, `/generators/tamagui`).

## packages/utils integration tests

`yarn workspace @safe-global/utils test:integration` runs `*.integration.test.ts` against a **live Safenet devnet** (`SAFENET_IT_RPC`); the default `test` run excludes it. Run it only when asked, and never name an ordinary unit test `*.integration.test.ts`.
