const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const cheerio = require('cheerio')

const OUT_DIR = 'out'
const MANIFEST_JS_FILENAME = 'chunks-sri-manifest.js'
const CHUNKS_DIR = path.join(OUT_DIR, '_next/static/chunks')

/**
 * Compute the SHA-384 SRI hash for a given file
 */
function computeSriHash(filePath) {
  const content = fs.readFileSync(filePath)
  const hash = crypto.createHash('sha384').update(content).digest('base64')
  return `sha384-${hash}`
}

/**
 * Process a single .html file: inject manifest script tag and add SRI to static scripts.
 * Single-pass optimization: both operations done in one HTML parse/write cycle.
 *
 * @param {string} htmlFilePath - Path to the HTML file
 * @param {string} manifestScriptPath - Public path to the SRI manifest script
 */
function processHtmlFile(htmlFilePath, manifestScriptPath) {
  const html = fs.readFileSync(htmlFilePath, 'utf8')
  const $ = cheerio.load(html)

  // 1. Inject manifest script tag in <head> (so it loads early)
  const container = $('head').length ? $('head') : $('body')
  container.append(`\n<script src="${manifestScriptPath}"></script>\n`)

  // 2. Add SRI integrity attributes to all local script tags
  let processedCount = 0
  $('script[src]').each((_, scriptEl) => {
    const scriptSrc = $(scriptEl).attr('src')

    // Skip external scripts (http/https) - they need separate handling
    if (!scriptSrc || scriptSrc.startsWith('http')) {
      return
    }

    // A root-relative src ("/_next/...") points into OUT_DIR, whatever folder the page is in.
    const baseDir = scriptSrc.startsWith('/') ? OUT_DIR : path.dirname(htmlFilePath)
    const scriptFilePath = path.join(baseDir, scriptSrc)
    if (!fs.existsSync(scriptFilePath)) {
      throw new Error(
        `${htmlFilePath} loads ${scriptSrc}, but ${scriptFilePath} does not exist, so the page cannot get SRI.`,
      )
    }

    $(scriptEl).attr('integrity', computeSriHash(scriptFilePath))
    processedCount++
  })

  // Write updated HTML back to disk (single write operation)
  fs.writeFileSync(htmlFilePath, $.html(), 'utf8')

  return processedCount
}

/**
 * Recursively traverse a directory, processing all .html files.
 *
 * @param {string} dirPath - Directory to process
 * @param {string} manifestScriptPath - Public path to the SRI manifest script
 * @returns {number} Total number of scripts processed
 */
function processAllHtmlFiles(dirPath, manifestScriptPath) {
  let totalProcessed = 0
  const entries = fs.readdirSync(dirPath, { withFileTypes: true })

  for (const entry of entries) {
    const entryPath = path.join(dirPath, entry.name)

    if (entry.isDirectory()) {
      totalProcessed += processAllHtmlFiles(entryPath, manifestScriptPath)
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      totalProcessed += processHtmlFile(entryPath, manifestScriptPath)
    }
  }

  return totalProcessed
}

const SRI_LOOKUP_MARKER = 'window.__CHUNK_SRI_MANIFEST'
// Matches the Turbopack runtime's chunk loader: `n=document.createElement("script");n.crossOrigin=null,n.src=t,`
const TURBOPACK_SCRIPT_LOADER = /(\w+)=document\.createElement\("script"\);((?:\1\.\w+=[^,;]+,)*)\1\.src=(\w+)([,;])/g

/**
 * Patch the Turbopack runtime so dynamically loaded chunks get an `integrity` attribute
 * from `window.__CHUNK_SRI_MANIFEST`. Runs before hashing so the manifest covers the patched runtime.
 * Idempotent: an already patched runtime is left unchanged.
 */
function patchTurbopackRuntime() {
  const runtimeFiles = fs.readdirSync(CHUNKS_DIR).filter((name) => /^turbopack-.*\.js$/.test(name))
  if (runtimeFiles.length === 0) {
    throw new Error(`No Turbopack runtime (turbopack-*.js) found in ${CHUNKS_DIR}. Run this after \`next build\`.`)
  }

  for (const name of runtimeFiles) {
    const filePath = path.join(CHUNKS_DIR, name)
    const content = fs.readFileSync(filePath, 'utf8')
    if (content.includes(SRI_LOOKUP_MARKER)) continue

    const loaderCount = (content.match(TURBOPACK_SCRIPT_LOADER) || []).length
    if (loaderCount !== 1) {
      throw new Error(
        `Expected one script chunk loader in ${filePath}, found ${loaderCount}. ` +
          'The Turbopack runtime changed; update TURBOPACK_SCRIPT_LOADER.',
      )
    }
    const patched = content.replace(
      TURBOPACK_SCRIPT_LOADER,
      (_, el, assignments, url, end) =>
        `${el}=document.createElement("script");${assignments}${el}.src=${url},` +
        `${SRI_LOOKUP_MARKER}&&${SRI_LOOKUP_MARKER}[${url}]&&(${el}.integrity=${SRI_LOOKUP_MARKER}[${url}])${end}`,
    )
    fs.writeFileSync(filePath, patched, 'utf8')
    console.log(`Patched the Turbopack runtime for SRI: ${name}`)
  }
}

/**
 * Generate chunk SRI manifest from actual files on disk
 * This runs AFTER Next.js export to ensure hashes match the final files
 */
function generateChunkManifest() {
  const manifest = {}

  // Recursively find all JS files in the chunks directory
  function findJsFiles(dir) {
    const files = []
    const entries = fs.readdirSync(dir, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        files.push(...findJsFiles(fullPath))
      } else if (entry.isFile() && entry.name.endsWith('.js')) {
        files.push(fullPath)
      }
    }
    return files
  }

  const jsFiles = findJsFiles(CHUNKS_DIR)

  for (const filePath of jsFiles) {
    // Compute hash from actual file content
    const hash = computeSriHash(filePath)

    // Convert file path to public URL
    // e.g., "out/_next/static/chunks/foo.js" -> "/_next/static/chunks/foo.js"
    const relativePath = path.relative(OUT_DIR, filePath)
    const publicPath = '/' + relativePath.replace(/\\/g, '/')

    manifest[publicPath] = hash
  }

  return manifest
}

/**
 * Write chunk SRI manifest to disk
 */
function writeChunkManifest(manifest) {
  const manifestPath = path.join(CHUNKS_DIR, MANIFEST_JS_FILENAME)

  const manifestJson = JSON.stringify(manifest, null, 2)

  const fileContents = `/**
 * Auto-generated chunk SRI manifest.
 * DO NOT EDIT.
 * Generated at: ${new Date().toISOString()}
 */
(function() {
  'use strict';

  // Validate manifest integrity
  var manifest = ${manifestJson};

  // Basic validation: check manifest is an object with valid SRI hashes
  if (typeof manifest !== 'object' || manifest === null) {
    console.error('[SRI] Invalid manifest: not an object');
    return;
  }

  // Validate hash format for first entry (sha384-base64)
  var firstKey = Object.keys(manifest)[0];
  if (firstKey && !/^sha384-[A-Za-z0-9+/=]+$/.test(manifest[firstKey])) {
    console.error('[SRI] Invalid manifest: malformed hash format');
    return;
  }

  // Freeze manifest to prevent tampering
  if (Object.freeze) {
    Object.freeze(manifest);
  }

  window.__CHUNK_SRI_MANIFEST = manifest;
})();
`

  fs.writeFileSync(manifestPath, fileContents, 'utf8')
  console.log(`Generated chunk SRI manifest with ${Object.keys(manifest).length} chunks`)
}

/**
 * Main entry point
 * Generates the chunk SRI manifest from actual files, then processes HTML files
 */
function main() {
  // E2E builds set NODE_ENV=cypress and ship without SRI, like scripts/build-service-worker.mjs.
  const nodeEnv = process.env.NODE_ENV || 'production'
  if (nodeEnv !== 'production') {
    console.log(`Skipping SRI: NODE_ENV is "${nodeEnv}", not "production".`)
    return
  }
  console.log('Generating SRI hashes from built files...')

  patchTurbopackRuntime()

  // 1. Generate chunk manifest from actual files on disk (after Next.js export)
  const chunkManifest = generateChunkManifest()
  writeChunkManifest(chunkManifest)

  // 2. Process HTML files: inject manifest script tag and add SRI to static scripts
  const manifestScriptPublicPath = `/_next/static/chunks/${MANIFEST_JS_FILENAME}`
  const totalProcessed = processAllHtmlFiles(OUT_DIR, manifestScriptPublicPath)

  console.log(`SRI processing complete: added integrity to ${totalProcessed} scripts across all HTML files.`)
}

main()
