import { configDefaults, defineConfig, mergeConfig } from 'vitest/config'
import preset from '../../config/test/presets/vitest-preset.mts'

export default mergeConfig(
  preset,
  defineConfig({
    test: {
      // Integration tests call a live chain; `yarn test:integration` runs them.
      exclude: [...configDefaults.exclude, '**/*.integration.test.ts'],
      coverage: { provider: 'istanbul', include: ['src/**/*.ts'] },
    },
  }),
)
