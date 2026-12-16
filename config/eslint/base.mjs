import globals from 'globals'
import pluginJs from '@eslint/js'
import tseslint from 'typescript-eslint'
import pluginReact from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import noExplicitAny from './no-explicit-any.mjs'
import cleanCodeLimits from './clean-code-limits.mjs'
import jsdocRules from './jsdoc.mjs'

/**
 * Shared ESLint base config for every workspace. A workspace adds only its platform rules on top.
 */
export default [
  pluginJs.configs.recommended,
  ...tseslint.configs.strict,
  pluginReact.configs.flat.recommended,
  pluginReact.configs.flat['jsx-runtime'],
  {
    // Only the classic hook rules: the React Compiler rules of react-hooks 7 need the compiler, which no app uses yet.
    plugins: { 'react-hooks': reactHooks },
    settings: { react: { version: 'detect' } },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': ['warn', { additionalHooks: 'useAsync' }],
      'react/prop-types': 'off',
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
  noExplicitAny,
  ...cleanCodeLimits,
  jsdocRules,
]
