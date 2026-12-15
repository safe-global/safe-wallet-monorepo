import unusedImports from 'eslint-plugin-unused-imports'
import typescriptEslint from '@typescript-eslint/eslint-plugin'
import noOnlyTests from 'eslint-plugin-no-only-tests'
import tsParser from '@typescript-eslint/parser'
import nextPlugin from '@next/eslint-plugin-next'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import importPlugin from 'eslint-plugin-import'
import globals from 'globals'
import prettier from 'eslint-config-prettier'
import storybook from 'eslint-plugin-storybook'
import { designSystemSyntaxRules } from '../../packages/views/eslint-design-system.mjs'
import noExplicitAny from '../../config/eslint/no-explicit-any.mjs'
import cleanCodeLimits from '../../config/eslint/clean-code-limits.mjs'
import jsdocRules from '../../config/eslint/jsdoc.mjs'
import { noReexportRules } from '../../config/eslint/no-reexport.mjs'
import {
  crossFeatureImportExpressionRules,
  crossFeatureRelativeImportPatterns,
  featurePublicImportExpressionRules,
  featurePublicImportPatterns,
} from '../../config/eslint/feature-public-imports.mjs'

// A Safe link without `spaceId` opens the Safe outside the Workspace of the current page. Matches a
// `query` property or variable that holds such an object, directly or in a conditional.
const safeQueryWithoutSpaceId =
  "ObjectExpression:has(> Property[key.name='safe']):not(:has(> Property[key.name='spaceId'])):not(:has(> SpreadElement))"
const safeLinkWithoutSpaceIdRules = [
  `Property[key.name='query'] > ${safeQueryWithoutSpaceId}`,
  `Property[key.name='query'] > ConditionalExpression > ${safeQueryWithoutSpaceId}`,
  `VariableDeclarator[id.name='query'] > ${safeQueryWithoutSpaceId}`,
  `VariableDeclarator[id.name='query'] > ConditionalExpression > ${safeQueryWithoutSpaceId}`,
].map((selector) => ({
  selector,
  message:
    'A Safe link must keep `spaceId`: use `useSafeLinkQuery()`, or wrap the query in `withSpaceId(query, spaceId)`. If the link must leave the Workspace, add `// eslint-disable-next-line no-restricted-syntax -- <reason>`.',
}))

// Faker continues one shared sequence, so story data is the same in every run only if the file seeds it first
const seedFakerInStoryData = {
  selector:
    "Program:has(ImportDeclaration[source.value=/faker|builders/]):not(:has(CallExpression[callee.object.name='faker'][callee.property.name='seed']))",
  message: 'Story data must be the same in every run: call faker.seed(<number>) after the imports.',
}

const noTestDataInStories = {
  selector: 'ImportDeclaration[source.value=/\\.testData$/]',
  message: 'testData files may be random and are for tests only. Move the data a story needs to a .storyData.ts file.',
}

const storyDataRules = [seedFakerInStoryData, noTestDataInStories]

const nextImportRestrictions = [
  { name: 'next', importNames: ['NextPage'], message: 'Type a page as a plain function component.' },
  { name: 'next/dynamic', message: 'Import dynamic from @/utils/dynamic, which does not depend on Next.' },
  { name: 'next/app', message: 'Type the app props yourself, as pages/_app.tsx does.' },
  { name: 'next/image', message: 'Use a plain <img>. Images are served unoptimized, so next/image adds nothing.' },
]

const config = [
  {
    ignores: [
      '**/node_modules/',
      '**/.next/',
      '**/.github/',
      '**/src/types/contracts/',
      '**/.storybook/test-runner.mjs',
      '**/.storybook/mocks/*.js',
      '**/public/mockServiceWorker.js',
      '**/public/step-up-complete.js',
      'out/',
      'build/',
      'next-env.d.ts',
    ],
  },
  {
    // The rules of eslint-config-next, without the package: it loads next at import time.
    files: ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
    plugins: {
      react,
      'react-hooks': reactHooks,
      import: importPlugin,
      'jsx-a11y': jsxA11y,
      '@next/next': nextPlugin,
    },
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    settings: {
      react: { version: 'detect' },
    },
    rules: {
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      ...nextPlugin.configs.recommended.rules,
      'import/no-anonymous-default-export': 'warn',
      'react/no-unknown-property': 'off',
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'react/jsx-no-target-blank': 'off',
      'jsx-a11y/alt-text': ['warn', { elements: ['img'], img: ['Image'] }],
      'jsx-a11y/aria-props': 'warn',
      'jsx-a11y/aria-proptypes': 'warn',
      'jsx-a11y/aria-unsupported-elements': 'warn',
      'jsx-a11y/role-has-required-aria-props': 'warn',
      'jsx-a11y/role-supports-aria-props': 'warn',
    },
  },
  prettier,
  ...storybook.configs['flat/recommended'],
  {
    files: ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
    plugins: {
      'unused-imports': unusedImports,
      '@typescript-eslint': typescriptEslint,
      'no-only-tests': noOnlyTests,
    },

    languageOptions: {
      parser: tsParser,
      ecmaVersion: 5,
      sourceType: 'module',

      parserOptions: {
        project: ['./tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },

    rules: {
      '@next/next/no-img-element': 'off',
      '@next/next/google-font-display': 'off',
      '@next/next/google-font-preconnect': 'off',
      '@next/next/no-page-custom-font': 'off',
      'unused-imports/no-unused-imports': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/await-thenable': 'error',
      'no-constant-condition': 'warn',

      'unused-imports/no-unused-vars': [
        'error',
        {
          varsIgnorePattern: '^_',
          ignoreRestSiblings: true,
          caughtErrors: 'none',
        },
      ],

      'react-hooks/exhaustive-deps': [
        'warn',
        {
          additionalHooks: 'useAsync',
        },
      ],
      // React Compiler rules from eslint-plugin-react-hooks 7. The app does not use the compiler yet.
      'react-hooks/config': 'off',
      'react-hooks/error-boundaries': 'off',
      'react-hooks/gating': 'off',
      'react-hooks/globals': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/incompatible-library': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/set-state-in-render': 'off',
      'react-hooks/static-components': 'off',
      'react-hooks/unsupported-syntax': 'off',
      'react-hooks/use-memo': 'off',

      'no-only-tests/no-only-tests': 'error',
      'object-shorthand': ['error', 'properties'],
      'jsx-quotes': ['error', 'prefer-double'],

      'react/jsx-curly-brace-presence': [
        'error',
        {
          props: 'never',
          children: 'never',
        },
      ],

      'no-restricted-imports': [
        'error',
        {
          paths: nextImportRestrictions,
          patterns: featurePublicImportPatterns,
        },
      ],

      // Design-system consistency: on <Button>, `className` is for LAYOUT only
      // (w-full, margins, grid placement). Height/padding/font-size/radius/background
      // are owned by the `size`/`variant` props — overriding them via className is what
      // makes buttons drift out of sync. If no size/variant fits a recurring need, add one
      // to components/ui/button.tsx. See the UI/Button story + apps/web/AGENTS.md
      // ("Component variants over custom styling").
      'no-restricted-syntax': [
        'error',
        ...designSystemSyntaxRules,
        ...safeLinkWithoutSpaceIdRules,
        ...featurePublicImportExpressionRules,
      ],
    },
  },
  // No barrels in features: a re-export makes every importer depend on every re-exported file, which ties
  // features into one import cycle and makes `jest --findRelatedTests` select most of the suite.
  {
    files: ['src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: nextImportRestrictions,
          patterns: [...featurePublicImportPatterns, ...crossFeatureRelativeImportPatterns],
        },
      ],
      'no-restricted-syntax': [
        'error',
        ...designSystemSyntaxRules,
        ...safeLinkWithoutSpaceIdRules,
        ...noReexportRules,
        ...featurePublicImportExpressionRules,
        ...crossFeatureImportExpressionRules,
      ],
    },
  },
  {
    files: ['src/features/*/public/**/index.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'Program', message: 'No index files in public/: name the file after what it exports.' },
      ],
    },
  },
  // The isolated-stack mocks run in Node with their own compiler settings, which the main tsconfig excludes.
  {
    files: ['e2e/environment/infra/mocks/*.ts'],
    languageOptions: { parserOptions: { project: ['./e2e/environment/infra/mocks/tsconfig.json'] } },
  },
  // No tsconfig includes JavaScript, so these files get only the rules that need no type information.
  {
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: { parserOptions: { project: null } },
    rules: { '@typescript-eslint/await-thenable': 'off' },
  },
  noExplicitAny,
  ...cleanCodeLimits,
  jsdocRules,
  // Tests build router mocks with a bare `safe` query, so only the design-system guards apply there.
  {
    files: ['**/*.test.ts', '**/*.test.tsx', '**/__tests__/**', '**/*.stories.tsx', 'src/tests/**', 'src/stories/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...designSystemSyntaxRules,
        ...noReexportRules,
        ...featurePublicImportExpressionRules,
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'jest',
          property: 'useRealTimers',
          message: 'Web tests run on the fake clock. See "Time and timers" in docs/TESTING.md.',
        },
      ],
    },
  },
  {
    files: ['**/*.stories.tsx', '**/*.stories.ts', 'src/stories/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...designSystemSyntaxRules,
        ...storyDataRules,
        ...noReexportRules,
        ...featurePublicImportExpressionRules,
      ],
    },
  },
  {
    files: ['**/*.storyData.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...designSystemSyntaxRules,
        ...safeLinkWithoutSpaceIdRules,
        ...storyDataRules,
        ...noReexportRules,
        ...featurePublicImportExpressionRules,
      ],
    },
  },
  // Override for story files: allow type-only imports from @storybook/react
  // since @storybook/nextjs re-exports these types but TypeScript doesn't always resolve them correctly
  {
    files: ['**/*.stories.tsx', '**/*.stories.ts'],
    rules: {
      'storybook/no-renderer-packages': 'off',
    },
  },
  // Last, so no later block replaces it. public/ mirrors the private layout: only the feature-root files sit at its top level.
  {
    files: ['src/features/*/public/*.{ts,tsx}', 'src/features/*/public/*/**/*.{ts,tsx}'],
    ignores: [
      'src/features/*/public/{types,constants,utils}.ts',
      'src/features/*/public/{components,hooks,store,services,utils,__tests__}/**',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Program',
          message:
            'Put public files in components/, hooks/, store/, services/ or utils/. Only types.ts, constants.ts and utils.ts sit at the top of public/.',
        },
      ],
    },
  },
]

export default config
