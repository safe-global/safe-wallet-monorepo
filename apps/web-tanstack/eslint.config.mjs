import unusedImports from 'eslint-plugin-unused-imports'
import noOnlyTests from 'eslint-plugin-no-only-tests'
import prettier from 'eslint-config-prettier'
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
  prettier,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'unused-imports': unusedImports,
      'no-only-tests': noOnlyTests,
    },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
        project: ['./tsconfig.json'],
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
      '@typescript-eslint/no-unused-vars': 'off',
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/await-thenable': 'error',
      'no-constant-condition': 'warn',
      'no-only-tests/no-only-tests': 'error',
      'no-restricted-imports': ['error', { patterns: featurePublicImportPatterns }],
      'no-restricted-syntax': ['error', ...featurePublicImportExpressionRules],
      'object-shorthand': ['error', 'properties'],
      'jsx-quotes': ['error', 'prefer-double'],
      'react/jsx-curly-brace-presence': ['error', { props: 'never', children: 'never' }],
    },
  },
]
