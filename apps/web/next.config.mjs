import path from 'path'
import withBundleAnalyzer from '@next/bundle-analyzer'
import createMDX from '@next/mdx'
import { readFile } from 'fs/promises'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pkgPath = path.join(__dirname, 'package.json')
const data = await readFile(pkgPath, 'utf-8')
const pkg = JSON.parse(data)

let commitHash = process.env.NEXT_PUBLIC_COMMIT_HASH
if (!commitHash) {
  try {
    commitHash = execSync('git rev-parse --short HEAD').toString().trim()
  } catch {
    commitHash = ''
  }
}

// E2E builds set NODE_ENV=cypress; they get no service worker, matching scripts/build-service-worker.mjs.
const isProd = process.env.NODE_ENV === 'production'
const enableExperimentalOptimizations = process.env.ENABLE_EXPERIMENTAL_OPTIMIZATIONS === '1'

// Pin volatile values for visual regression builds to avoid Chromatic diffs
if (process.env.VISUAL_REGRESSION_BUILD === 'true') {
  commitHash = 'vistest'
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export', // static site export

  transpilePackages: ['@safe-global/store', '@safe-global/theme'],
  images: {
    unoptimized: true,
  },

  env: {
    NEXT_PUBLIC_COMMIT_HASH: commitHash,
    NEXT_PUBLIC_APP_VERSION: process.env.VISUAL_REGRESSION_BUILD === 'true' ? 'vistest' : pkg.version,
    NEXT_PUBLIC_APP_HOMEPAGE: pkg.homepage,
    VISUAL_REGRESSION_BUILD: process.env.VISUAL_REGRESSION_BUILD || '',
    NEXT_PUBLIC_SERVICE_WORKER_ENABLED: String(isProd),
  },

  pageExtensions: ['js', 'jsx', 'md', 'mdx', 'ts', 'tsx'],
  reactStrictMode: false,
  productionBrowserSourceMaps: true,
  agentRules: false,
  logging: {
    browserToTerminal: false,
  },
  experimental: {
    // Stops next dev/build from writing upgrade instructions into AGENTS.md.
    agentUpgrade: false,
    ...(isProd || enableExperimentalOptimizations
      ? { optimizePackageImports: ['lodash', 'date-fns', '@gnosis.pm/zodiac'] }
      : {}),
  },
  turbopack: {
    rules: {
      '*.svg': {
        loaders: [
          {
            loader: '@svgr/webpack',
            options: {
              prettier: false,
              svgo: false,
              svgoConfig: {
                plugins: [{ name: 'preset-default', params: { overrides: { removeViewBox: false } } }],
              },
              titleProp: true,
            },
          },
        ],
        as: '*.js',
      },
      // The static export never uses the dev server render, so the dev server compiles every page as empty.
      '*': {
        condition: {
          all: ['development', { not: 'browser' }, { path: /(^|\/)apps\/web\/src\/pages\/(?!_document)/ }],
        },
        loaders: [path.join(__dirname, 'scripts/dev-server-page-stub-loader.cjs')],
      },
    },
    resolveAlias: {
      'bn.js': '../../node_modules/bn.js/lib/bn.js',
    },
  },
}

const withMDX = createMDX({
  extension: /\.(md|mdx)?$/,
  jsx: true,
  options: {
    remarkPlugins: ['remark-gfm'],
  },
})

export default withBundleAnalyzer({ enabled: process.env.ANALYZE === 'true' })(withMDX(nextConfig))
