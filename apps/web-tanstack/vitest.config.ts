import path from 'node:path'
import { defineConfig, mergeConfig } from 'vitest/config'
import preset from '../../config/test/presets/vitest-preset.mts'

const compat = path.resolve(import.meta.dirname, 'src/compat')
const webRoot = path.resolve(import.meta.dirname, '../web')

export default mergeConfig(
  preset,
  defineConfig({
    resolve: {
      alias: [
        { find: /^@\/public\/(.*)$/, replacement: `${webRoot}/public/$1` },
        { find: /^@\/storybook\/(.*)$/, replacement: `${webRoot}/.storybook/$1` },
        { find: /^(?:@|src)\/(.*)$/, replacement: `${webRoot}/src/$1` },
        { find: /^next\/(router|link|head|dynamic|navigation)$/, replacement: `${compat}/next-$1.tsx` },
        { find: 'next/dist/client/resolve-href', replacement: `${compat}/next-resolve-href.ts` },
      ],
    },
    // The app's tsconfig preserves JSX, which Vitest would follow.
    oxc: { jsx: { runtime: 'automatic' } },
    test: {
      setupFiles: ['./vitest.setup.ts'],
      coverage: { provider: 'istanbul', include: ['src/**/*.{ts,tsx}'], exclude: ['src/**/*.stories.tsx'] },
    },
  }),
)
