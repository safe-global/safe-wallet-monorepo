import globals from 'globals'
import tseslint from 'typescript-eslint'
import baseConfig from '../../config/eslint/base.mjs'

export default [
  {
    ignores: [
      'android/',
      'ios/',
      '.expo/',
      'dist/',
      'web-build/',
      'storybook-static/',
      '.storybook/storybook.requires.ts',
    ],
  },
  { files: ['**/*.{js,mjs,cjs,ts,jsx,tsx}'] },
  { languageOptions: { globals: globals.browser } },
  ...baseConfig,
  ...tseslint.configs.stylistic,
  {
    // Expo config plugins and the Jest file mocks run in Node as CommonJS.
    files: ['expo-plugins/**/*.js', '__mocks__/**/*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['jest.*.js'],
    languageOptions: { globals: { ...globals.node, ...globals.jest } },
  },
  {
    rules: {
      // React Native: JSX text is not HTML, and static assets load with require().
      'react/no-unescaped-entities': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/consistent-type-definitions': 'off',
      curly: 'error',
    },
  },
]
