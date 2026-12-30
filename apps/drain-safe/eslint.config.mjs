import baseConfig from '../../config/eslint/base.mjs'

const config = [
  {
    ignores: ['**/node_modules/', '**/build/', '**/vite.config.ts', '**/vitest.config.ts'],
  },
  ...baseConfig,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: 'module',
      parserOptions: {
        project: ['./tsconfig.json'],
      },
    },
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
    },
  },
]

export default config
