import path from 'node:path'
import { configDefaults, defineConfig } from 'vitest/config'
import { reactNative } from 'vitest-native'
import { workspaceAliases } from '../../config/test/presets/vitest-preset.mts'

// Set here because a worker thread cannot change its time zone
process.env.TZ = 'UTC'

export default defineConfig({
  plugins: [
    // Babel turns `async` into an imported helper, which a hoisted vi.mock factory would use before the import
    reactNative({
      platform: 'ios',
      engine: 'native',
      transform: ['tamagui', '@tamagui/font-dm-sans', '@tamagui/animations-reanimated', '@tamagui/toast'],
      projectBabel: 'never',
      hotRuntime: { mode: 'auto', freshRuntime: true },
    }),
  ],
  resolve: {
    alias: [
      {
        find: /^.+\.(jpg|jpeg|png|gif|webp|svg|ttf|otf|woff2?|mp4|webm|wav|mp3)$/,
        replacement: path.join(import.meta.dirname, '__mocks__/fileMock.js'),
      },
      ...workspaceAliases,
      { find: /^@\/(.*)$/, replacement: path.join(import.meta.dirname, '$1') },
    ],
  },
  test: {
    globals: true,
    clearMocks: true,
    // Testing Library's own stepping of the fake clock does not wait for a module import or a mocked response
    env: { RNTL_SKIP_AUTO_DETECT_FAKE_TIMERS: 'true' },
    fakeTimers: { shouldAdvanceTime: true },
    taskTitleValueFormatTruncate: 0,
    include: ['{src,config}/**/*.test.{ts,tsx}'],
    exclude: [...configDefaults.exclude, 'e2e/**'],
    setupFiles: ['./src/tests/vitest.globals.ts', './src/tests/vitest.setup.tsx'],
    coverage: {
      provider: 'istanbul',
      include: ['src/**'],
      exclude: ['src/**/*.stories.{js,jsx,ts,tsx}', 'src/tests/**', 'src/types/**', 'src/**/*.snap'],
      reporter: ['json-summary', 'html', 'text-summary', 'lcov'],
    },
  },
})
