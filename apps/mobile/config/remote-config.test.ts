import * as fs from 'fs'
import * as path from 'path'
import Ajv2020 from 'ajv/dist/2020'
import { FEATURES } from '@safe-global/utils/utils/chains'
import decl from './remote-config.json'
import schema from './remote-config.schema.json'

const enumKeys = new Set<string>(Object.values(FEATURES))
const declaredKeys = decl.features.map((f) => f.key)

const MOBILE_SRC = path.join(__dirname, '..', 'src')
const UTILS_SRC = path.join(__dirname, '..', '..', '..', 'packages', 'utils', 'src')

// Keys that mobile reads only inside a shared module, mapped to that module under @safe-global/utils
const KEYS_READ_IN_SHARED_MODULES: Record<string, string> = {
  EIP1559: 'hooks/useDefaultGasPrice',
  QUEUE_SERVICE: 'hooks/useDelegateMutations',
}

/** Reads the mobile app source, without tests and stories. */
const readMobileSources = (dir: string): string[] =>
  fs
    .readdirSync(dir, { recursive: true, encoding: 'utf-8' })
    .filter((rel) => /\.(ts|tsx)$/.test(rel) && !/\.(test|spec|stories)\.(ts|tsx)$/.test(rel))
    .map((rel) => path.join(dir, rel))
    .filter((full) => fs.statSync(full).isFile())
    .map((full) => fs.readFileSync(full, 'utf-8'))

const mobileSources = readMobileSources(MOBILE_SRC)

const usedKeys = new Set([
  ...mobileSources.flatMap((source) => [...source.matchAll(/\bFEATURES\.([A-Z0-9_]+)/g)].map((match) => match[1])),
  ...Object.keys(KEYS_READ_IN_SHARED_MODULES),
])

describe('MOBILE remote-config declaration', () => {
  it('validates against remote-config.schema.json', () => {
    const ajv = new Ajv2020({ allErrors: true })
    const validate = ajv.compile(schema)
    const valid = validate(decl)
    expect(validate.errors ?? []).toEqual([])
    expect(valid).toBe(true)
  })

  it('declares the MOBILE service', () => {
    expect(decl.service).toBe('MOBILE')
  })

  it('has no duplicate feature keys', () => {
    expect(new Set(declaredKeys).size).toBe(declaredKeys.length)
  })

  // Mobile declares a subset of the shared FEATURES enum (not every key is used on mobile).
  it('every declared key is a valid FEATURES value', () => {
    const unknown = declaredKeys.filter((k) => !enumKeys.has(k))
    expect(unknown).toEqual([])
  })

  // Drift detection: the declaration must stay in lockstep with the features the
  // mobile source actually references via FEATURES.<KEY>.
  it('every FEATURES key used in mobile source is declared', () => {
    const undeclared = [...usedKeys].filter((k) => !declaredKeys.includes(k))
    expect(undeclared).toEqual([])
  })

  it('every declared key is actually used in mobile source (no dead declarations)', () => {
    const unused = declaredKeys.filter((k) => !usedKeys.has(k))
    expect(unused).toEqual([])
  })

  it.each(Object.entries(KEYS_READ_IN_SHARED_MODULES))(
    '%s is read in @safe-global/utils/%s, which mobile imports',
    (key, modulePath) => {
      const moduleSource = fs.readFileSync(path.join(UTILS_SRC, `${modulePath}.ts`), 'utf-8')

      const isImportedByMobile = mobileSources.some((source) => source.includes(`'@safe-global/utils/${modulePath}'`))

      expect(moduleSource).toContain(`FEATURES.${key}`)
      expect(isImportedByMobile).toBe(true)
    },
  )
})
