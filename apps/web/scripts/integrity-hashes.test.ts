/**
 * @vitest-environment node
 */
import { spawnSync } from 'child_process'
import crypto from 'crypto'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { faker } from '@faker-js/faker'
import * as cheerio from 'cheerio'

const SCRIPT = path.join(__dirname, 'integrity-hashes.cjs')
const CHUNKS_DIR = path.join('_next', 'static', 'chunks')
const CHUNKS_SRC = '/_next/static/chunks'
const CHUNK_SRC = `${CHUNKS_SRC}/main.js`
const MANIFEST_NAME = /^chunks-sri-manifest-[0-9a-f]{16}\.js$/
const SCRIPT_LOADER = 'n=document.createElement("script");n.crossOrigin=null,n.src=t,document.head.appendChild(n);'
const PATCHED_LOADER =
  'n=document.createElement("script");n.crossOrigin=null,n.src=t,' +
  'window.__CHUNK_SRI_MANIFEST&&window.__CHUNK_SRI_MANIFEST[t]&&(n.integrity=window.__CHUNK_SRI_MANIFEST[t]),' +
  'document.head.appendChild(n);'

const page = (scriptSrc: string): string =>
  `<!DOCTYPE html><html><head><script src="${scriptSrc}"></script></head><body></body></html>`

const writeFile = (filePath: string, content: string): void => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, content)
}

const sha384 = (filePath: string): string =>
  `sha384-${crypto.createHash('sha384').update(fs.readFileSync(filePath)).digest('base64')}`

const sha256Prefix = (filePath: string): string =>
  crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 16)

const findManifestSrc = (outDir: string): string => {
  const names = fs.readdirSync(path.join(outDir, CHUNKS_SRC)).filter((name) => MANIFEST_NAME.test(name))
  expect(names).toHaveLength(1)
  return `${CHUNKS_SRC}/${names[0]}`
}

const runScript = (cwd: string, nodeEnv = 'production') =>
  spawnSync(process.execPath, [SCRIPT], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: nodeEnv } as NodeJS.ProcessEnv,
  })

const integrityBySrc = (htmlFile: string): Record<string, string | undefined> => {
  const $ = cheerio.load(fs.readFileSync(htmlFile, 'utf8'))
  return Object.fromEntries(
    $('script[src]')
      .map((_, el) => [[$(el).attr('src'), $(el).attr('integrity')]])
      .get(),
  )
}

describe('integrity-hashes', () => {
  let workDir: string
  let outDir: string
  let runtimeFile: string

  beforeEach(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'integrity-hashes-'))
    outDir = path.join(workDir, 'out')
    runtimeFile = path.join(outDir, CHUNKS_DIR, 'turbopack-runtime.js')
    writeFile(path.join(outDir, CHUNK_SRC), faker.lorem.paragraph())
    writeFile(runtimeFile, SCRIPT_LOADER)
  })

  afterEach(() => {
    fs.rmSync(workDir, { recursive: true, force: true })
  })

  it('makes the Turbopack script loader read integrity from the chunk SRI manifest', () => {
    const result = runScript(workDir)

    expect(result.status).toBe(0)
    expect(fs.readFileSync(runtimeFile, 'utf8')).toBe(PATCHED_LOADER)
  })

  it('fails when the Turbopack runtime has no script loader', () => {
    writeFile(runtimeFile, 'document.head.appendChild(document.createElement("link"));')

    const result = runScript(workDir)

    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('Expected one script chunk loader')
  })

  it('fails when the Turbopack runtime has two script loaders', () => {
    writeFile(runtimeFile, SCRIPT_LOADER + SCRIPT_LOADER)

    const result = runScript(workDir)

    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('found 2')
  })

  it('adds SRI to E2E builds too (NODE_ENV=cypress)', () => {
    const result = runScript(workDir, 'cypress')

    expect(result.status).toBe(0)
    expect(fs.readFileSync(runtimeFile, 'utf8')).toBe(PATCHED_LOADER)
    findManifestSrc(outDir)
  })

  it('adds integrity to every script of a page in a subfolder', () => {
    const subfolderPage = path.join(outDir, 'settings', 'setup.html')
    writeFile(subfolderPage, page(CHUNK_SRC))

    const result = runScript(workDir)

    expect(result.status).toBe(0)
    const manifestSrc = findManifestSrc(outDir)
    expect(integrityBySrc(subfolderPage)).toEqual({
      [CHUNK_SRC]: sha384(path.join(outDir, CHUNK_SRC)),
      [manifestSrc]: sha384(path.join(outDir, manifestSrc)),
    })
  })

  it('adds integrity to every script of a top-level page', () => {
    const topLevelPage = path.join(outDir, 'welcome.html')
    writeFile(topLevelPage, page(CHUNK_SRC))

    const result = runScript(workDir)

    expect(result.status).toBe(0)
    const manifestSrc = findManifestSrc(outDir)
    expect(integrityBySrc(topLevelPage)).toEqual({
      [CHUNK_SRC]: sha384(path.join(outDir, CHUNK_SRC)),
      [manifestSrc]: sha384(path.join(outDir, manifestSrc)),
    })
  })

  it('names the manifest after a hash of its content, so it can be cached as immutable', () => {
    const result = runScript(workDir)

    expect(result.status).toBe(0)
    const manifestSrc = findManifestSrc(outDir)
    expect(manifestSrc).toContain(sha256Prefix(path.join(outDir, manifestSrc)))
  })

  it('fails when a page loads a script that is not in the export', () => {
    writeFile(path.join(outDir, 'settings', 'setup.html'), page('/_next/static/chunks/missing.js'))

    const result = runScript(workDir)

    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('loads /_next/static/chunks/missing.js, but')
  })
})
