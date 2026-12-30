import path from 'node:path'
import type { ViteUserConfig } from 'vitest/config'

const repoRoot = path.resolve(import.meta.dirname, '../../..')

/** Resolves the workspace packages to their sources. */
export const workspaceAliases = [
  // The package's index loads every locale, which costs each test file about 75 ms
  { find: /^@faker-js\/faker$/, replacement: '@faker-js/faker/locale/en' },
  { find: /^@safe-global\/(utils|store|theme|views)\/(.*)$/, replacement: `${repoRoot}/packages/$1/src/$2` },
  { find: /^@safe-global\/test\/(.*)$/, replacement: `${repoRoot}/config/test/$1` },
]

export const jsdomEnvironment = `${repoRoot}/config/test/presets/jsdom-environment.ts`
export const setupFile = `${repoRoot}/config/test/presets/vitest-setup.ts`

const preset: ViteUserConfig = {
  resolve: { alias: workspaceAliases },
  test: {
    globals: true,
    environment: jsdomEnvironment,
    clearMocks: true,
    // Full values in the names of `it.each` tests
    taskTitleValueFormatTruncate: 0,
    setupFiles: [setupFile],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
}

export default preset
