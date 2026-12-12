# Remote-config declaration (web)

`remote-config.json` declares the runtime feature flags the **web** app expects in
the Safe Config Service, scoped to the `WALLET_WEB` service, validated against
`remote-config.schema.json`.

It does **not** change runtime behaviour — `hasFeature(chain, FEATURES.X)` still
reads the chain's `features` array from the gateway. The Config Service diffs
against this file when it seeds or verifies `Feature` rows for a release.

## Fields

| Field           | Maps to `Feature`     | Notes                                                                    |
| --------------- | --------------------- | ------------------------------------------------------------------------ |
| `key`           | `Feature.key`         | A `FEATURES` value that web code reads.                                  |
| `description`   | `Feature.description` | Code is authoritative.                                                   |
| `scope`         | `Feature.scope`       | `GLOBAL`, `PER_CHAIN` or `EXCLUDE_CHAINS`.                               |
| `enabled`       | Row exists            | `false`: reconcile does not create the flag.                             |
| `defaultChains` | `Feature.chains`      | Release-time seed (chain IDs). Empty for `GLOBAL`. See the scopes below. |

### Scopes

- `GLOBAL`: on for every chain.
- `PER_CHAIN`: on only for the chains in `defaultChains`. Use it when a flag is on for a few chains.
- `EXCLUDE_CHAINS`: on for every chain except the chains in `defaultChains`. Use it when a flag is
  off for a few chains. A chain added to the Config Service later gets the flag, so do not use it
  for a feature that needs work on each new chain.

## Adding a flag

1. Add the key to the `FEATURES` enum in
   [`packages/utils/src/utils/chains.ts`](../../../packages/utils/src/utils/chains.ts).
2. Add a matching entry here (`key`, `description`, `scope`, `enabled`, `defaultChains`),
   with `"enabled": false`.
3. `remote-config.test.ts` (the sync test) fails if web code (`apps/web/src`,
   `packages/utils/src`, `packages/store/src`) reads a flag that is not declared, if a
   declared flag is not read anywhere, or if the file is schema-invalid.
4. Decide the flag's state on the default chains of the isolated E2E stack: add the key
   to `on` in
   [`test-chain-features.json`](../e2e/environment/infra/scripts/cfg_management/test-chain-features.json),
   or to `off`. The sync test fails until the flag is in one of them. A fork can switch
   on more flags through `TEST_CHAIN_EXTRA_FEATURES`, as the Ethereum fork does for
   `PORTFOLIO_ENDPOINT` and `POSITIONS`. The question of
   E2E coverage comes later, in the PR that releases the flag.

## Removing a flag

When the code stops reading a flag, remove its entry here and from `test-chain-features.json` in the same PR. The sync test fails on a declared flag that nothing reads.

## Releasing a flag

A flag with `"enabled": false` is off everywhere: reconcile does not create its
`Feature` row. When the feature is ready, open a PR that changes it to `true`. That PR
is the place to confirm the definition of done, for example the E2E coverage. A flag
shared with mobile must have the same `enabled` value in both files.

The sync test requires E2E coverage for a released flag. Add the key to `flags` of the
specs that cover the feature in
[`playwright-specs.mjs`](../e2e/environment/playwright-specs.mjs). A flag in `flags` must be
`on` in the E2E stack, or in `TEST_CHAIN_EXTRA_FEATURES` of a fork that the spec lists in
`chains`. Otherwise the spec runs with the feature hidden. If no spec covers it,
give the reason in
[`released-without-e2e.json`](../e2e/environment/released-without-e2e.json), which QA or
the web team must approve.

On the PR that releases a flag, the isolated E2E workflow runs the covering specs 5
times (the `playwright burnin` job). A failure fails `Isolated E2E result`. The workflow
also posts a "Flag release checklist" comment for the reviewer, together with the E2E
report link.

After the release that contains the change, reconcile shows an `ADD`. For a
`PER_CHAIN` or `EXCLUDE_CHAINS` flag, choose the chains in the admin or seed them with `defaultChains`.
Changing `enabled` back to `false` makes reconcile offer to remove the row.

On release, an operator reconciles flags via the Config Service admin "Reconcile
flags" view. `scope`, `enabled` and `defaultChains` of every released flag match
production. To refresh them, run the Config Service `export_remote_config --service
WALLET_WEB` (or `MOBILE`) command against production and copy those three fields.
Keep the descriptions in this file, and keep the flags that production does not
have yet.
