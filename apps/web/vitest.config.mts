import path from 'node:path'
import { readFileSync } from 'node:fs'
import { configDefaults, defineConfig } from 'vitest/config'
import { jsdomEnvironment, setupFile, workspaceAliases } from '../../config/test/presets/vitest-preset.mts'
import { FAKE_CLOCK_START } from './vitest.clock.ts'

const { version, homepage } = JSON.parse(readFileSync(path.join(import.meta.dirname, 'package.json'), 'utf8'))

export const COVERAGE_THRESHOLDS = { branches: 56, functions: 62, lines: 78, statements: 76 }

// Twice the asyncUtilTimeout in vitest.setup.js, so a failed waitFor reports itself
const TIMEOUT_MS = process.env.CI ? 20_000 : 10_000

const isShard = process.argv.some((argument) => argument.startsWith('--shard'))

export default defineConfig({
  resolve: {
    alias: [
      { find: /^.+\.svg$/, replacement: path.join(import.meta.dirname, 'mocks/svg.js') },
      { find: /^@\/public\/(.*)$/, replacement: path.join(import.meta.dirname, 'public/$1') },
      { find: /^@\/storybook\/(.*)$/, replacement: path.join(import.meta.dirname, '.storybook/$1') },
      { find: /^(?:@|src)\/(.*)$/, replacement: path.join(import.meta.dirname, 'src/$1') },
      ...workspaceAliases,
    ],
  },
  test: {
    globals: true,
    clearMocks: false,
    environment: jsdomEnvironment,
    // Reuses a worker and its compiled modules, and still gives every file its own context
    pool: 'vmForks',
    // Contexts leak the native ES modules they load, so a worker restarts at this size
    vmMemoryLimit: '1.5GB',
    environmentOptions: {
      jsdom: { url: 'http://localhost/balances?safe=rin:0xb3b83bf204C458B461de9B0CD2739DB152b4fa5A' },
    },
    env: {
      NEXT_PUBLIC_APP_VERSION: process.env.NEXT_PUBLIC_APP_VERSION || version,
      NEXT_PUBLIC_APP_HOMEPAGE: process.env.NEXT_PUBLIC_APP_HOMEPAGE || homepage,
    },
    setupFiles: [setupFile, './vitest.setup.js'],
    include: ['{src,scripts,config}/**/*.test.{ts,tsx}', '../../packages/views/src/**/*.test.{ts,tsx}'],
    // The Storybook snapshot tests have their own config and CI workflow.
    exclude: [...configDefaults.exclude, '**/*.stories.test.tsx', '../../packages/views/**/*.stories.test.tsx'],
    // Full values in the names of `it.each` tests
    taskTitleValueFormatTruncate: 0,
    // `styles.foo` is 'foo'
    css: { modules: { classNameStrategy: 'non-scoped' } },
    testTimeout: TIMEOUT_MS,
    hookTimeout: TIMEOUT_MS,
    // Every test starts at the same instant, so results never depend on when the suite runs
    // A fake queueMicrotask runs at the next clock step, after promises queued later; React and Base UI rely on the order
    fakeTimers: { shouldAdvanceTime: true, now: FAKE_CLOCK_START, toNotFake: ['queueMicrotask'] },
    coverage: {
      provider: 'istanbul',
      // The merged report and the coverage comment need every shard, also one with a failed test
      reportOnFailure: true,
      reporter: ['text', 'lcov'],
      // packages/views has no test run of its own
      allowExternal: true,
      exclude: ['**/src/tests/**', '**/src/types/contracts/**'],
      // A shard covers part of the code, so merge-test-reports.mjs checks the merged coverage instead
      thresholds: isShard ? undefined : COVERAGE_THRESHOLDS,
    },
  },
})
