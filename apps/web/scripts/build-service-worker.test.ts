/**
 * @vitest-environment node
 */
import { spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

const SCRIPT = path.join(__dirname, 'build-service-worker.mjs')
const PUBLIC_FILE = 'images/logo.svg'
const CHUNK_FILE = '_next/static/chunks/main.js'

const writeFile = (filePath: string, content: string): void => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, content)
}

const runScript = (cwd: string, nodeEnv = 'production') =>
  spawnSync(process.execPath, [SCRIPT], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: nodeEnv } as NodeJS.ProcessEnv,
  })

describe('build-service-worker', () => {
  let webDir: string
  let outDir: string
  let swFile: string

  beforeEach(() => {
    webDir = fs.mkdtempSync(path.join(os.tmpdir(), 'build-service-worker-'))
    outDir = path.join(webDir, 'out')
    swFile = path.join(outDir, 'sw.js')
    writeFile(path.join(webDir, 'src/service-workers/index.ts'), "self.addEventListener('push', () => {})\n")
    writeFile(path.join(webDir, 'public', PUBLIC_FILE), '<svg/>')
    writeFile(path.join(outDir, PUBLIC_FILE), '<svg/>')
    writeFile(path.join(outDir, '_offline.html'), '<html></html>')
    writeFile(path.join(outDir, CHUNK_FILE), 'console.log(1)')
  })

  afterEach(() => {
    fs.rmSync(webDir, { recursive: true, force: true })
  })

  it('precaches public files and the offline page, and imports the push worker', () => {
    const result = runScript(webDir)

    expect(result.status).toBe(0)
    const sw = fs.readFileSync(swFile, 'utf8')
    const pushWorker = fs.readdirSync(outDir).find((name) => /^worker-.+\.js$/.test(name))
    expect(pushWorker).toBeDefined()
    expect(sw).toContain(`importScripts("/${pushWorker}")`)
    expect(sw).toContain(`url:"${PUBLIC_FILE}"`)
    expect(sw).toContain('url:"/_offline"')
  })

  it('does not precache _next/static, so the runtime cache loads chunks on use', () => {
    const result = runScript(webDir)

    expect(result.status).toBe(0)
    expect(fs.readFileSync(swFile, 'utf8')).not.toContain(CHUNK_FILE)
  })

  it('builds no service worker outside production (E2E builds use NODE_ENV=cypress)', () => {
    const result = runScript(webDir, 'cypress')

    expect(result.status).toBe(0)
    expect(fs.existsSync(swFile)).toBe(false)
  })

  it('fails when a public file is not in the export', () => {
    fs.rmSync(path.join(outDir, PUBLIC_FILE))

    const result = runScript(webDir)

    expect(result.status).not.toBe(0)
    expect(result.stderr).toMatch(new RegExp(`1 public files are not in .+, e\\.g\\. ${PUBLIC_FILE}`))
    expect(fs.existsSync(swFile)).toBe(false)
  })

  it('fails when the export has no offline page', () => {
    fs.rmSync(path.join(outDir, '_offline.html'))

    const result = runScript(webDir)

    expect(result.status).not.toBe(0)
    expect(fs.existsSync(swFile)).toBe(false)
  })
})
