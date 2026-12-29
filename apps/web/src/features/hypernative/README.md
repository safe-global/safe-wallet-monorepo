# Hypernative Guard Detection

`useIsHypernativeGuard` reports whether the Safe's guard is a HypernativeGuard. It fetches the guard's bytecode and checks that it contains every function selector of one of the ABIs in `HYPERNATIVE_GUARD_ABIS` (`services/hypernativeGuardCheck.ts`).

## Supporting a new guard version

When Hypernative deploys a guard with different function signatures:

1. Add the new ABI JSON next to `public/services/HypernativeGuard.abi.json`.
2. Add it to `HYPERNATIVE_GUARD_ABIS`. Keep the old ABI while Safes still use the old guard.

An ABI that does not match a deployed guard gives a false negative: the Safe looks unprotected.

## Notes

- `FEATURES.HYPERNATIVE_RELAX_GUARD_CHECK` skips the ABI check and accepts any guard contract. Use it as a fallback when detection fails in production.
- The check searches the selectors anywhere in the bytecode, so data that looks like a selector can match. Requiring every selector of an ABI keeps false positives unlikely.
