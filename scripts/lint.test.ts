import { spawnSync } from 'child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import os from 'os'
import path from 'path'

const LINT_SCRIPT = path.join(__dirname, 'lint.mjs')
const SUPPRESSIONS_FILE = 'biome-suppressions.json'
const NO_DEBUGGER = 'lint/suspicious/noDebugger'
const NO_VAR = 'lint/suspicious/noVar'

const CONFIG = {
  linter: { rules: { preset: 'none', suspicious: { noDebugger: 'error', noVar: 'error', noDoubleEquals: 'warn' } } },
}

describe('lint script', () => {
  // Biome loads type information only for files below the config that the script passes to it.
  const REPO_ROOT = path.join(__dirname, '..')
  let root = os.tmpdir()
  let workspace: string

  const write = (file: string, content: string) => writeFileSync(path.join(workspace, file), content)
  const recordViolations = (suppressions: object) => write(SUPPRESSIONS_FILE, JSON.stringify(suppressions))
  const readRecorded = () => JSON.parse(readFileSync(path.join(workspace, SUPPRESSIONS_FILE), 'utf-8'))
  const lint = (...args: string[]) =>
    spawnSync(process.execPath, [LINT_SCRIPT, ...args], {
      cwd: workspace,
      encoding: 'utf-8',
      env: { ...process.env, GITHUB_ACTIONS: 'false' },
    })

  beforeEach(() => {
    workspace = mkdtempSync(path.join(root, 'lint-script-'))
    write('biome.json', JSON.stringify(CONFIG))
  })

  afterEach(() => {
    rmSync(workspace, { recursive: true, force: true })
  })

  it('fails on a violation that is not recorded', () => {
    write('a.js', 'debugger\n')

    const { status, stdout } = lint()

    expect(status).toBe(1)
    expect(stdout).toContain('a.js:1:1 error')
    expect(stdout).toContain(NO_DEBUGGER)
  })

  it('passes when every violation is recorded', () => {
    write('a.js', 'debugger\ndebugger\n')
    recordViolations({ 'a.js': { [NO_DEBUGGER]: 2 } })

    const { status, stdout } = lint()

    expect(status).toBe(0)
    expect(stdout).not.toContain('a.js')
  })

  it('reports every violation of the rule in the file when there are more than recorded', () => {
    write('a.js', 'debugger\ndebugger\n')
    recordViolations({ 'a.js': { [NO_DEBUGGER]: 1 } })

    const { status, stdout } = lint()

    expect(status).toBe(1)
    expect(stdout).toContain('2 errors')
  })

  it('fails when a recorded violation no longer occurs', () => {
    write('a.js', 'a()\n')
    recordViolations({ 'a.js': { [NO_DEBUGGER]: 1 } })

    const { status, stdout } = lint()

    expect(status).toBe(1)
    expect(stdout).toContain('--prune-suppressions')
  })

  it('does not call the records of other files stale when it lints one file', () => {
    write('a.js', 'a()\n')
    write('b.js', 'debugger\n')
    recordViolations({ 'b.js': { [NO_DEBUGGER]: 1 } })

    const { status } = lint('a.js')

    expect(status).toBe(0)
  })

  it('lowers the recorded count when it prunes', () => {
    write('a.js', 'debugger\n')
    recordViolations({ 'a.js': { [NO_DEBUGGER]: 3, [NO_VAR]: 1 } })

    const { status } = lint('--prune-suppressions')

    expect(status).toBe(0)
    expect(readRecorded()).toEqual({ 'a.js': { [NO_DEBUGGER]: 1 } })
  })

  it('records only the given rule', () => {
    write('a.js', 'debugger\nvar a = 1\n')

    const { status, stdout } = lint('--suppress-rule', NO_DEBUGGER)

    expect(readRecorded()).toEqual({ 'a.js': { [NO_DEBUGGER]: 1 } })
    expect(status).toBe(1)
    expect(stdout).toContain(NO_VAR)
  })

  it.each(['// @ts-nocheck', '/** @param {string} id */', '/* biome-ignore-all lint/plugin/complexity: legacy */'])(
    'rejects %s above the first line of code',
    (comment) => {
      spawnSync('git', ['init'], { cwd: workspace })
      write('a.ts', `${comment}\nexport const a = 1\n`)

      const { status, stdout } = lint()

      expect(status).toBe(1)
      expect(stdout).toContain('a.ts:1:1 error')
    },
  )

  describe('with type information', () => {
    beforeAll(() => {
      root = REPO_ROOT
    })

    beforeEach(() => {
      rmSync(path.join(workspace, 'biome.json'))
    })

    afterAll(() => {
      root = os.tmpdir()
    })

    it.each([
      [
        'rejects an await of a plain value',
        "const read = () => 'a'\nexport const run = async () => { await read() }\n",
        1,
      ],
      [
        'accepts an awaited act()',
        'declare function act(run: () => void): void\nexport const run = async () => { await act(async () => {}) }\n',
        0,
      ],
    ])('%s', (_name, source, expectedStatus) => {
      write('a.ts', source)

      const { status } = lint('--type-aware')

      expect(status).toBe(expectedStatus)
    })
  })

  it('prints warnings without failing', () => {
    write('a.js', 'a(b == 1)\n')

    const { status, stdout } = lint()

    expect(status).toBe(0)
    expect(stdout).toContain('0 errors, 1 warnings')
  })

  it('fails when Biome cannot load its configuration', () => {
    write('biome.json', '{ "linter": { "unknownKey": true } }')
    write('a.js', 'a()\n')

    const { status } = lint()

    expect(status).not.toBe(0)
    expect(existsSync(path.join(workspace, SUPPRESSIONS_FILE))).toBe(false)
  })
})
