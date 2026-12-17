import { plugin as shadcn } from '@shadcn/lint'
import { designSystemSyntaxRules } from './eslint-design-system.mjs'
import baseConfig from '../../config/eslint/base.mjs'
import { noReexportRules } from '../../config/eslint/no-reexport.mjs'

const TEST_FILES = ['**/*.test.{ts,tsx}', '**/__tests__/**/*.{ts,tsx}']

export default [
  { ignores: ['**/*.stories.tsx', '**/__mocks__/**'] },
  ...baseConfig,
  {
    name: 'views/production-code',
    files: ['src/**/*.{ts,tsx}'],
    ignores: TEST_FILES,
    plugins: { shadcn },
    rules: {
      'shadcn/no-raw-colors': 'error',
      'no-restricted-syntax': ['error', ...designSystemSyntaxRules, ...noReexportRules],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'next/image',
              message: 'Use a plain <img>. Images are served unoptimized, so next/image adds nothing.',
            },
          ],
          patterns: [
            {
              group: ['@/*', '@views/*', '**/apps/web*/**'],
              message:
                'Views must not import from an app. Move what you need into @safe-global/views or pass it in as a prop.',
            },
          ],
        },
      ],
    },
  },
  {
    name: 'views/tests',
    files: TEST_FILES,
    rules: { 'no-restricted-syntax': ['error', ...noReexportRules] },
  },
]
