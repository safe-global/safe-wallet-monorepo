# Shared Config AI Contributor Guidelines

Guidance for the workspaces under `config/` (`test`, `eslint`, `tsconfig`). For monorepo-wide rules, see the root [AGENTS.md](../AGENTS.md). Most rules here concern `config/test` (`@safe-global/test`), the shared test workspace that **both** `apps/web` and `apps/mobile` consume.

## Verifying config/ changes

`yarn verify:changed` **silently skips** files under `config/`, so a green verify run says nothing about a config/ change. `@safe-global/test` has no test/lint/type-check scripts of its own; verify through its consumers instead:

```bash
yarn turbo run test --filter=@safe-global/web --filter=@safe-global/mobile --force
```

`--force` is required: turbo's `test` task doesn't hash `config/test` files, so a cached green pass can hide a breaking change.

## MSW fixtures are mostly generated (never edit those by hand)

The JSON files under `test/msw/fixtures/` are downloaded from the staging CGW by `test/msw/scripts/fetch-fixtures.ts` — treat them like `AUTO_GENERATED/` output. Two are maintained by hand and the script never writes them: `safe-apps/mainnet.json` and `safes/sepolia.json`. Adding a key to `SAFES` writes a new `safes/<key>.json`: add an `Edit(...)` deny line for it in `.claude/settings.json`.

The script saves each remote image as a local WebP file in `apps/web/.storybook/mock-assets/`: commit the new images with the fixtures. The `vitalik` fixtures keep only the tokens in `KEPT_TOKENS`.

To refresh or add a generated fixture:

```bash
node config/test/msw/scripts/fetch-fixtures.ts [--safe=ef-safe | --group=transactions | --group=swaps | --group=staking]
```

Without `--safe=<key>` or `--group=<name>` it re-fetches and overwrites **all** fixtures. Both flags only accept the `=` form. `createTransactionHandlersFromFixture` serves the `transactions` group and is not part of any default handler set.

The `swaps` and `staking` groups fail when the gateway returns a `txInfo.type` other than the one they expect. Staging decodes CoW orders only while the CoW API answers, so a `Custom` swap means record again later, not edit the JSON.

## Scenario names are a cross-workspace contract

The fixture scenario ids (`efSafe`, `vitalik`, `empty`, `spamTokens`, `safeTokenHolder`, defined in `test/msw/fixtures/index.ts` and `test/msw/handlers/fromFixtures.ts`) are consumed by name in three places — renaming or adding one touches all of them:

- `createMockStory` in web Storybook (`apps/web/src/stories/mocks/`)
- `apps/web/src/tests/scenario-utils.tsx`
- the web tests under `apps/web/src/tests/__tests__/`

Mobile consumes only the static default handlers from `test/msw/handlers.ts` (scenario-agnostic), so scenario renames don't reach it — handler changes do.
