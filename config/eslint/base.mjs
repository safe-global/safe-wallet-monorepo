import globals from 'globals'
import pluginJs from '@eslint/js'
import tseslint from 'typescript-eslint'
import pluginReact from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import unusedImports from 'eslint-plugin-unused-imports'
import noOnlyTests from 'eslint-plugin-no-only-tests'
import prettier from 'eslint-config-prettier'
import noExplicitAny from './no-explicit-any.mjs'
import cleanCodeLimits from './clean-code-limits.mjs'
import jsdocRules from './jsdoc.mjs'

/**
 * Shared ESLint base config for every workspace. A workspace adds only its platform rules on top.
 */
export default [
  { ignores: ['**/coverage/'] },
  pluginJs.configs.recommended,
  ...tseslint.configs.strict,
  pluginReact.configs.flat.recommended,
  pluginReact.configs.flat['jsx-runtime'],
  prettier,
  {
    plugins: {
      'react-hooks': reactHooks,
      'unused-imports': unusedImports,
      'no-only-tests': noOnlyTests,
    },
    settings: { react: { version: 'detect' } },
    rules: {
      // Only the classic hook rules: the React Compiler rules of react-hooks 7 need the compiler, which no app uses yet.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': ['warn', { additionalHooks: 'useAsync' }],
      'react/prop-types': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'error',
        { varsIgnorePattern: '^_', argsIgnorePattern: '^_', ignoreRestSiblings: true, caughtErrors: 'none' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-only-tests/no-only-tests': 'error',
      'object-shorthand': ['error', 'properties'],
      'jsx-quotes': ['error', 'prefer-double'],
      curly: 'error',
      'react/jsx-curly-brace-presence': ['error', { props: 'never', children: 'never' }],
    },
  },
  {
    files: ['*.{js,cjs,mjs}', 'scripts/**/*.{js,cjs,mjs}', 'e2e/**/*.{js,cjs,mjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['jest.*.{js,cjs,mjs}'],
    languageOptions: { globals: { ...globals.node, ...globals.jest } },
  },
  {
    // CommonJS can only load modules with require().
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    // Jest loads a .js config as CommonJS in the packages without "type": "module".
    files: ['jest.*.js'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  noExplicitAny,
  ...cleanCodeLimits,
  jsdocRules,
]
