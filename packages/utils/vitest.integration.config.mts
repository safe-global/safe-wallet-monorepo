import { defineConfig } from 'vitest/config'
import { workspaceAliases } from '../../config/test/presets/vitest-preset.mts'

/** Runs only `*.integration.test.ts` against the live chain in `SAFENET_IT_RPC`; the tests skip themselves without it. */
export default defineConfig({
  resolve: { alias: workspaceAliases },
  test: {
    globals: true,
    environment: 'node',
    clearMocks: true,
    include: ['src/**/*.integration.test.ts'],
  },
})
