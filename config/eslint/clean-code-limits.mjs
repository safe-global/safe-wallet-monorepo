import eslintComments from '@eslint-community/eslint-plugin-eslint-comments'

const SOURCE_FILES = ['**/*.{ts,tsx,mts,cts}']
const TEST_AND_STORY_FILES = [
  '**/*.test.{ts,tsx}',
  '**/*.spec.{ts,tsx}',
  '**/*.stories.tsx',
  '**/__tests__/**',
  '**/__mocks__/**',
  '**/tests/**',
]
const LIMIT_RULES = ['complexity', 'max-depth', 'max-params', 'max-lines-per-function']

// Existing violations are listed in each workspace's eslint-suppressions.json, so only new ones fail.
export default [
  {
    files: SOURCE_FILES,
    plugins: { '@eslint-community/eslint-comments': eslintComments },
    rules: {
      complexity: ['error', 8],
      'max-depth': ['error', 3],
      'max-params': ['error', 5],
      // ESLint keeps only the last options of a rule, so this list repeats the entry of no-explicit-any.mjs.
      '@eslint-community/eslint-comments/no-restricted-disable': [
        'error',
        '@typescript-eslint/no-explicit-any',
        ...LIMIT_RULES,
      ],
    },
  },
  {
    // A `describe` callback or a story holds many cases, so its length says nothing about one function.
    files: SOURCE_FILES,
    ignores: TEST_AND_STORY_FILES,
    rules: {
      'max-lines-per-function': ['error', { max: 100, skipBlankLines: true, skipComments: true }],
    },
  },
]
