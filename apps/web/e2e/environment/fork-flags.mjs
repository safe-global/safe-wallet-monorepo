/**
 * The flag modes of the isolated stack (infra/scripts/production_flags.py builds their fork flags):
 * - `production`: the flags that production serves to the web wallet, for pull requests and releases
 * - `production+pending`: production plus the flags that remote-config.json releases, for the state after the flip
 * - `all`: the fixed list in test-chain-features.json, for every merge to dev
 * A spec that declares a flag that its mode has off runs on its own stack with that flag added.
 */
import { playwrightSpecs } from './playwright-specs.mjs'

export const PRODUCTION = 'production'
export const PENDING = 'production+pending'
export const ALL = 'all'
export const FLAG_MODES = [PRODUCTION, PENDING, ALL]
const SEPOLIA = '11155111'

/**
 * The flag modes that `SAFE_E2E_FLAG_MODES` lists, and the fork flags that `SAFE_E2E_FLAGS` holds for them.
 * A release runs `production+pending` only when it differs from `production`.
 */
export function flagRuns(env = process.env) {
  const modes = (env.SAFE_E2E_FLAG_MODES || ALL).split(',').map((mode) => mode.trim())
  const unknown = modes.filter((mode) => !FLAG_MODES.includes(mode))
  if (unknown.length) throw new Error(`Unknown flag mode ${unknown.join(', ')}; use ${FLAG_MODES.join(', ')}`)
  if (modes.every((mode) => mode === ALL)) return { modes, forkFlags: {} }
  if (!env.SAFE_E2E_FLAGS) {
    throw new Error(`Flag modes ${modes.join(', ')} need SAFE_E2E_FLAGS from production_flags.py`)
  }
  const forkFlags = JSON.parse(env.SAFE_E2E_FLAGS)
  const samePending = JSON.stringify(forkFlags[PENDING]) === JSON.stringify(forkFlags[PRODUCTION])
  const redundant = (mode) => mode === PENDING && modes.includes(PRODUCTION) && samePending
  return { modes: modes.filter((mode) => !redundant(mode)), forkFlags }
}

/**
 * The flags that `spec` declares and that `chainFlags` has off on a chain of the spec: the forks it adds, because its
 * feature runs there, or else Sepolia.
 */
export function missingFlags(spec, chainFlags, registry = playwrightSpecs) {
  const entry = registry[spec] ?? {}
  const chains = entry.chains?.length ? entry.chains.map(String) : [SEPOLIA]
  return (entry.flags ?? []).filter((flag) => chains.some((chainId) => !chainFlags[chainId]?.includes(flag)))
}

/** `specs` grouped by the comma-joined flags they miss in `chainFlags`; the specs that miss none are under '' */
export function groupByMissingFlags(specs, chainFlags, registry = playwrightSpecs) {
  const groups = new Map()
  for (const spec of specs) {
    const key = [...new Set(missingFlags(spec, chainFlags, registry))].sort().join(',')
    groups.set(key, [...(groups.get(key) ?? []), spec])
  }
  return groups
}
