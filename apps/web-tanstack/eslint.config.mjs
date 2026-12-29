import baseConfig from '../../config/eslint/base.mjs'
import {
  featurePublicImportExpressionRules,
  featurePublicImportPatterns,
} from '../../config/eslint/feature-public-imports.mjs'

// Same rules as apps/web/eslint.config.mjs minus Next and Storybook, for the reused @/* source.
export default [
  {
    ignores: ['**/node_modules/', '**/dist/'],
  },
  ...baseConfig,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
        // Lints the test setup and the Vite plugin tests too, which tsconfig.json does not include.
        projectService: { allowDefaultProject: ['jest.setup.ts', 'plugins/*.test.ts'] },
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        window: 'readonly',
        document: 'readonly',
        console: 'readonly',
        process: 'readonly',
        URLSearchParams: 'readonly',
        HTMLAnchorElement: 'readonly',
        HTMLImageElement: 'readonly',
      },
    },
    rules: {
      '@typescript-eslint/await-thenable': 'error',
      'no-restricted-imports': ['error', { patterns: featurePublicImportPatterns }],
      'no-restricted-syntax': ['error', ...featurePublicImportExpressionRules],
    },
  },
]
