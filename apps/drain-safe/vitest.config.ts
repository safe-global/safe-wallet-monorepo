import { defineConfig, mergeConfig } from 'vitest/config'
import { jsdomEnvironment, setupFile } from '../../config/test/presets/vitest-preset.mts'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      globals: true,
      clearMocks: false,
      taskTitleValueFormatTruncate: 0,
      environment: jsdomEnvironment,
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: [setupFile, './src/setupTests.ts'],
      coverage: { provider: 'istanbul', reporter: ['text', 'lcov'], allowExternal: true },
    },
  }),
)
