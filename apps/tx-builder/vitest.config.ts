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
      env: {
        VITE_GATEWAY_URL: '',
        VITE_TENDERLY_SIMULATE_ENDPOINT_URL: 'https://simulation.test/simulate',
        VITE_TENDERLY_PROJECT_NAME: 'project',
        VITE_TENDERLY_ORG_NAME: 'org',
      },
      coverage: {
        provider: 'istanbul',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/main.tsx'],
        reporter: ['text', 'lcov'],
      },
    },
  }),
)
