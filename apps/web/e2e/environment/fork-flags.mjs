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

function parseFlagModes(text = ALL) {
  const flagModes = text.split(',').map((flagMode) => flagMode.trim())
  const unknown = flagModes.filter((flagMode) => !FLAG_MODES.includes(flagMode))
  if (unknown.length) {
    throw new Error(`Unknown flag mode ${unknown.join(', ')}; use ${FLAG_MODES.join(', ')}`)
  }
  return flagModes
}

function parseForkFlags(text, flagModes) {
  const fix = 'set SAFE_E2E_FORK_FLAGS to the JSON that production_flags.py prints'
  if (!text) {
    throw new Error(`Flag modes ${flagModes.join(', ')} have no fork flags; ${fix}`)
  }
  let forkFlags
  try {
    forkFlags = JSON.parse(text)
  } catch (error) {
    throw new Error(`SAFE_E2E_FORK_FLAGS is not valid JSON (${error.message}); ${fix}`)
  }
  const isChainFlags = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
  const missing = flagModes.filter((flagMode) => flagMode !== ALL && !isChainFlags(forkFlags?.[flagMode]))
  if (missing.length) {
    throw new Error(`SAFE_E2E_FORK_FLAGS has no ${missing.join(', ')} flags; ${fix}`)
  }
  return forkFlags
}

/**
 * The flag runs of `SAFE_E2E_FLAG_MODES`, each with its flag mode, the prefix of its entry names and the flags of each
 * fork from `SAFE_E2E_FORK_FLAGS`; `all` has no fork flags, because its forks keep the fixed list. A run of
 * `production+pending` next to `production` is dropped when it would seed the same flags.
 */
export function flagRuns(env = process.env) {
  const flagModes = parseFlagModes(env.SAFE_E2E_FLAG_MODES)
  const needsForkFlags = flagModes.some((flagMode) => flagMode !== ALL)
  const forkFlags = needsForkFlags ? parseForkFlags(env.SAFE_E2E_FORK_FLAGS, flagModes) : {}
  const samePending = JSON.stringify(forkFlags[PENDING]) === JSON.stringify(forkFlags[PRODUCTION])
  const redundant = (flagMode) => flagMode === PENDING && flagModes.includes(PRODUCTION) && samePending
  return flagModes
    .filter((flagMode) => !redundant(flagMode))
    .map((flagMode, index) => ({ flagMode, prefix: index ? 'next' : '', chainFlags: forkFlags[flagMode] }))
}

/**
 * The flags that `spec` declares and that `chainFlags` has off on a chain of the spec: the forks it adds, because its
 * feature runs there, or else Sepolia. Without `chainFlags` the forks keep the fixed list, so nothing is missing.
 */
export function missingFlags(spec, chainFlags, registry = playwrightSpecs) {
  if (!chainFlags) {
    return []
  }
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
