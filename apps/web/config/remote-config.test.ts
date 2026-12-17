import * as fs from 'fs'
import * as path from 'path'
import Ajv2020 from 'ajv/dist/2020'
import { FEATURES } from '@safe-global/utils/utils/chains'
import decl from './remote-config.json'
import schema from './remote-config.schema.json'
import mobileDecl from '../../mobile/config/remote-config.json'
import mobileSchema from '../../mobile/config/remote-config.schema.json'
import testChainFeatures from '../e2e/environment/infra/scripts/cfg_management/test-chain-features.json'
import releasedWithoutE2e from '../e2e/environment/released-without-e2e.json'
import { playwrightSpecs } from '../e2e/environment/playwright-specs.mjs'

const enumKeys = new Set<string>(Object.values(FEATURES))
const declaredKeys = decl.features.map((f) => f.key)

const REPO_ROOT = path.join(__dirname, '..', '..', '..')
// The default fork; the registry lists only the forks a spec needs besides it
const SEPOLIA = 11155111
const WEB_SOURCE_DIRS = ['apps/web/src', 'packages/utils/src', 'packages/store/src'].map((dir) =>
  path.join(REPO_ROOT, dir),
)

const isProductionSource = (rel: string): boolean =>
  /\.(ts|tsx)$/.test(rel) &&
  !/\.(test|spec|stories)\.(ts|tsx)$/.test(rel) &&
  !/(^|\/)(tests|__tests__|__mocks__)\//.test(rel)

/**
 * Collects every `FEATURES.<KEY>` member access in the web app and the shared
 * packages it uses (excluding tests, mocks and stories), so the declaration stays
 * in lockstep with what the code reads.
 */
const collectUsedFeatureKeys = (dirs: string[]): Set<string> => {
  const used = new Set<string>()
  for (const dir of dirs) {
    const entries = fs.readdirSync(dir, { recursive: true, encoding: 'utf-8' })
    for (const rel of entries) {
      if (!isProductionSource(rel)) {
        continue
      }
      const full = path.join(dir, rel)
      if (!fs.statSync(full).isFile()) {
        continue
      }
      const source = fs.readFileSync(full, 'utf-8')
      for (const match of source.matchAll(/\bFEATURES\.([A-Z0-9_]+)/g)) {
        used.add(match[1])
      }
    }
  }
  return used
}

// packages/utils/src/utils/ens.ts spells this key as a string to stay free of the FEATURES import
const KEYS_READ_AS_STRINGS = ['DOMAIN_LOOKUP']

const usedKeys = new Set([...collectUsedFeatureKeys(WEB_SOURCE_DIRS), ...KEYS_READ_AS_STRINGS])

describe('WALLET_WEB remote-config declaration', () => {
  it('validates against remote-config.schema.json', () => {
    const ajv = new Ajv2020({ allErrors: true })
    const validate = ajv.compile(schema)
    const valid = validate(decl)
    expect(validate.errors ?? []).toEqual([])
    expect(valid).toBe(true)
  })

  it('accepts an EXCLUDE_CHAINS flag that lists the chains where it is off', () => {
    const validate = new Ajv2020({ allErrors: true }).compile(schema)
    const flag = { key: 'X', description: 'X', scope: 'EXCLUDE_CHAINS', enabled: true, defaultChains: ['4217'] }
    expect(validate({ service: 'WALLET_WEB', features: [flag] })).toBe(true)
  })

  it('uses the same schema as mobile', () => {
    expect(mobileSchema).toEqual(schema)
  })

  it('declares the WALLET_WEB service', () => {
    expect(decl.service).toBe('WALLET_WEB')
  })

  it('has no duplicate feature keys', () => {
    expect(new Set(declaredKeys).size).toBe(declaredKeys.length)
  })

  it('every declared key is a valid FEATURES value', () => {
    const unknown = declaredKeys.filter((k) => !enumKeys.has(k))
    expect(unknown).toEqual([])
  })

  it('every FEATURES key used in web source is declared', () => {
    const undeclared = [...usedKeys].filter((k) => !declaredKeys.includes(k))
    expect(undeclared).toEqual([])
  })

  it('every declared key is actually used in web source (no dead declarations)', () => {
    const unused = declaredKeys.filter((k) => !usedKeys.has(k))
    expect(unused).toEqual([])
  })

  // A key shared with mobile is one Feature row in the Config Service, so both files must agree.
  it('declares a key shared with mobile with the same description, scope, enabled and defaultChains', () => {
    const mobileByKey = new Map(mobileDecl.features.map((f) => [f.key, f]))
    const mismatched = decl.features
      .filter((f) => mobileByKey.has(f.key))
      .filter((f) => {
        const mobile = mobileByKey.get(f.key)
        return (
          mobile?.description !== f.description ||
          mobile?.scope !== f.scope ||
          mobile?.enabled !== f.enabled ||
          JSON.stringify(mobile?.defaultChains) !== JSON.stringify(f.defaultChains)
        )
      })
      .map((f) => f.key)
    expect(mismatched).toEqual([])
  })
})

describe('E2E test-chain flags (test-chain-features.json)', () => {
  const onKeys: string[] = testChainFeatures.on
  const offKeys: string[] = testChainFeatures.off

  it('lists every declared flag as on or off', () => {
    const undecided = declaredKeys.filter((k) => !onKeys.includes(k) && !offKeys.includes(k))
    expect(undecided).toEqual([])
  })

  it('does not list a flag as both on and off', () => {
    expect(onKeys.filter((k) => offKeys.includes(k))).toEqual([])
  })

  it('has no duplicate keys', () => {
    expect(new Set(onKeys).size).toBe(onKeys.length)
    expect(new Set(offKeys).size).toBe(offKeys.length)
  })

  it('lists only declared flags as off', () => {
    expect(offKeys.filter((k) => !declaredKeys.includes(k))).toEqual([])
  })

  it('lists only declared flags as on', () => {
    expect(onKeys.filter((k) => !declaredKeys.includes(k))).toEqual([])
  })
})

describe('E2E coverage of released flags', () => {
  const enabledKeys = decl.features.filter((f) => f.enabled).map((f) => f.key)
  const specFlags: Record<string, string[]> = Object.fromEntries(
    Object.entries(playwrightSpecs as Record<string, { flags?: string[] }>).map(([spec, entry]) => [
      spec,
      entry.flags ?? [],
    ]),
  )
  const coveredKeys = new Set(Object.values(specFlags).flat())
  const reasons: Record<string, string> = releasedWithoutE2e
  const reasonKeys = Object.keys(reasons)
  const compose = fs.readFileSync(
    path.join(__dirname, '..', 'e2e', 'environment', 'infra', 'docker-compose.test.yml'),
    'utf8',
  )
  const forkExtraKeys: Record<number, string[]> = Object.fromEntries(
    compose
      .split(/\n {2}cfg-(?=chain-|init:)/)
      .slice(1)
      .flatMap((block) => {
        const chainId = block
          .match(/FORK_CHAIN_ID: (?:'(\d+)'|\$\{FORK_CHAIN_ID:-(\d+)\})/)
          ?.slice(1)
          .find(Boolean)
        const extra = block.match(/TEST_CHAIN_EXTRA_FEATURES: (\S+)/)?.[1]
        return chainId && extra ? [[Number(chainId), extra.split(',')]] : []
      }),
  )

  it('names only declared flags in the Playwright spec registry', () => {
    const unknown = Object.entries(specFlags).flatMap(([spec, keys]) =>
      keys.filter((k) => !declaredKeys.includes(k)).map((k) => `${spec}: ${k}`),
    )
    expect(unknown).toEqual([])
  })

  it('reads the extra flags of the forks from the compose file', () => {
    expect(forkExtraKeys[1]).toEqual(expect.arrayContaining(['PORTFOLIO_ENDPOINT', 'POSITIONS']))
    expect(forkExtraKeys[SEPOLIA]).toEqual(expect.arrayContaining(['POLICY_RECIPIENT_ALLOWLIST']))
  })

  it('names only flags that the E2E stack switches on for a chain of the spec', () => {
    const entries = Object.entries(playwrightSpecs as Record<string, { flags?: string[]; chains?: number[] }>)
    const off = entries.flatMap(([spec, entry]) =>
      (entry.flags ?? [])
        .filter((k) => !testChainFeatures.on.includes(k))
        .filter((k) => ![SEPOLIA, ...(entry.chains ?? [])].some((chainId) => forkExtraKeys[chainId]?.includes(k)))
        .map((k) => `${spec}: ${k}`),
    )
    expect(off).toEqual([])
  })

  it('covers every released flag with a spec or gives a reason in released-without-e2e.json', () => {
    const uncovered = enabledKeys.filter((k) => !coveredKeys.has(k) && !reasonKeys.includes(k))
    expect(uncovered).toEqual([])
  })

  it('gives reasons only for released flags that no spec covers', () => {
    const stale = reasonKeys.filter((k) => !enabledKeys.includes(k) || coveredKeys.has(k))
    expect(stale).toEqual([])
  })

  it('gives a non-empty reason for every flag released without a spec', () => {
    expect(reasonKeys.filter((k) => reasons[k].trim() === '')).toEqual([])
  })
})
