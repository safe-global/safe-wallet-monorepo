// Builds the PWA service worker into `out/` after `next build`. Turbopack has no webpack plugin hook,
// so this replaces @ducanh2912/next-pwa with the same precache list, runtime caching and offline page.
// The precache holds `public/` and the offline page only. The runtime caches fill with `_next/static` on use.
// Run it from apps/web, as `yarn build` does.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import nextEnv from '@next/env'
import { build } from 'esbuild'
import { generateSW } from 'workbox-build'

const WEB_DIR = process.cwd()
const OUT_DIR = path.join(WEB_DIR, 'out')
const PUBLIC_DIR = path.join(WEB_DIR, 'public')
const CUSTOM_WORKER_ENTRY = path.join(WEB_DIR, 'src/service-workers/index.ts')
const OFFLINE_PAGE = '/_offline'
const GENERATED_PUBLIC_FILE = /^(sw\.js|(workbox|fallback|swe-worker|worker)-.*\.js)(\.map)?$/

/** Bundles the push-notification worker and returns its file name inside `out/`. */
async function buildCustomWorker() {
  const publicEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.startsWith('NEXT_PUBLIC_')))
  const result = await build({
    entryPoints: [CUSTOM_WORKER_ENTRY],
    entryNames: 'worker-[hash]',
    outdir: OUT_DIR,
    bundle: true,
    minify: true,
    sourcemap: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    define: { 'process.env': JSON.stringify({ ...publicEnv, NODE_ENV: 'production' }) },
    metafile: true,
    logLevel: 'warning',
  })
  const outputs = Object.keys(result.metafile.outputs).filter((file) => file.endsWith('.js'))
  if (outputs.length !== 1) {
    throw new Error(`Expected one service worker bundle for ${CUSTOM_WORKER_ENTRY}, got: ${outputs.join(', ')}`)
  }
  return path.basename(outputs[0])
}

function listPublicFiles() {
  return readdirSync(PUBLIC_DIR, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !GENERATED_PUBLIC_FILE.test(entry.name))
    .map((entry) => path.relative(PUBLIC_DIR, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
}

function fileRevision(filePath) {
  return createHash('md5').update(readFileSync(filePath)).digest('hex')
}

// Workbox serializes these callbacks into sw.js, so they must not reference anything outside their own body.
const offlineFallback = {
  handlerDidError: async ({ request }) =>
    request.destination === 'document' ? caches.match('/_offline', { ignoreSearch: true }) : Response.error(),
}

const startUrlRedirectFix = {
  cacheWillUpdate: async ({ response }) =>
    response && response.type === 'opaqueredirect'
      ? new Response(response.body, { status: 200, statusText: 'OK', headers: response.headers })
      : response,
}

const runtimeCaching = [
  {
    urlPattern: '/',
    handler: 'NetworkFirst',
    options: { cacheName: 'start-url', plugins: [startUrlRedirectFix, offlineFallback] },
  },
  {
    urlPattern: /\.(js|css|png|jpg|jpeg|gif|webp|svg|ico|ttf|woff|woff2|eot)$/,
    handler: 'CacheFirst',
    options: {
      cacheName: 'static-assets',
      expiration: { maxEntries: 1000, maxAgeSeconds: 60 * 60 * 24 * 365 },
      plugins: [offlineFallback],
    },
  },
  {
    urlPattern: ({ request }) => request.mode === 'navigate',
    handler: 'NetworkFirst',
    options: {
      cacheName: 'pages',
      expiration: { maxEntries: 32, maxAgeSeconds: 60 * 60 * 24 },
      plugins: [offlineFallback],
    },
  },
]

async function main() {
  const nodeEnv = process.env.NODE_ENV || 'production'
  if (nodeEnv !== 'production') {
    console.log(`Skipping the service worker: NODE_ENV is "${nodeEnv}", not "production".`)
    return
  }
  nextEnv.loadEnvConfig(WEB_DIR, false, { info: () => {}, error: console.error })

  const publicFiles = listPublicFiles()
  const missingFiles = publicFiles.filter((file) => !existsSync(path.join(OUT_DIR, file)))
  if (missingFiles.length > 0) {
    throw new Error(
      `${missingFiles.length} public files are not in ${OUT_DIR}, e.g. ${missingFiles[0]}. Run this after next build.`,
    )
  }

  const customWorker = await buildCustomWorker()
  const { count, size, warnings } = await generateSW({
    swDest: path.join(OUT_DIR, 'sw.js'),
    globDirectory: OUT_DIR,
    globPatterns: publicFiles,
    globIgnores: ['**/*.map'],
    additionalManifestEntries: [
      { url: OFFLINE_PAGE, revision: fileRevision(path.join(OUT_DIR, `${OFFLINE_PAGE}.html`)) },
    ],
    importScripts: [`/${customWorker}`],
    skipWaiting: true,
    clientsClaim: true,
    cleanupOutdatedCaches: true,
    ignoreURLParametersMatching: [/^utm_/, /^fbclid$/],
    mode: 'production',
    runtimeCaching,
  })
  warnings.forEach((warning) => console.warn(`Service worker warning: ${warning}`))
  console.log(
    `Service worker: precached ${count} files (${(size / 1024 / 1024).toFixed(1)} MB), imports /${customWorker}`,
  )
}

main().catch((error) => {
  console.error('Failed to build the service worker:', error)
  process.exit(1)
})
