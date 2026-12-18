import nextPlugin from '@next/eslint-plugin-next'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import importPlugin from 'eslint-plugin-import'
import globals from 'globals'
import storybook from 'eslint-plugin-storybook'
import { plugin as shadcn } from '@shadcn/lint'
import { designSystemSyntaxRules } from '../../packages/views/eslint-design-system.mjs'
import baseConfig from '../../config/eslint/base.mjs'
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

// Classes a control's `size`/`inputSize` prop owns. Width and margins stay with the caller.
const SIZED_BY_PROP = ['h-*', 'min-h-*', 'max-h-*', 'size-*']

// What a page may change on a design-system component with `className`; everything else is a variant or size.
const restyleContracts = [
  {
    pattern:
      '^(Button|SelectTrigger|Input|InputGroup|InputGroupInput|InputGroupTextarea|InputGroupButton|InputGroupAddon|InputGroupText|SearchInput|Badge|Chip|Toggle|TabsList|TabsTrigger)$',
    allow: ['layout'],
    deny: SIZED_BY_PROP,
  },
  { pattern: '^(Dialog|AlertDialog|Sheet|Drawer)Content$', allow: ['layout'], deny: ['max-w-*', 'min-w-*', 'w-[*]'] },
  { pattern: '^Typography$', allow: ['layout', 'text-overflow', 'line-clamp', 'text-wrap'] },
  // A skeleton takes the size and corners of the content it stands in for.
  { pattern: '^Skeleton$', allow: ['layout', 'shape'] },
  // Column padding belongs to the table that lays out the columns.
  { pattern: '^Table(Cell|Head)$', allow: ['layout', 'spacing'] },
]

// Hook classes that CSS modules target with :global(), so they exist outside the theme.
const GLOBAL_HOOK_CLASSES = ['errorMessage', 'ethHashInfo-name']

const shadcnLint = {
  name: 'web/shadcn-lint',
  files: ['src/**/*.tsx'],
  plugins: { shadcn },
  settings: {
    shadcn: {
      ui: '@safe-global/views/components/ui',
      // The `classnames` package is imported under both spellings; only `classNames` is built in.
      mergeFunctions: ['classnames'],
      note: 'Design-system rules and exceptions: apps/web/AGENTS.md, "Component variants over custom styling".',
    },
  },
  rules: {
    'shadcn/no-restyle': ['warn', { allow: ['layout'], contracts: restyleContracts }],
    'shadcn/no-raw-colors': 'error',
    'shadcn/no-arbitrary-values': 'warn',
    'shadcn/no-inline-styles': ['warn', { allow: ['--*'] }],
    'shadcn/no-unknown-classes': ['error', { allow: GLOBAL_HOOK_CLASSES }],
    'shadcn/require-static-classes': 'warn',
  },
}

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
  ...baseConfig,
  {
    // The rules of eslint-config-next, without the package: it loads next at import time.
    files: ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
    plugins: {
      import: importPlugin,
      'jsx-a11y': jsxA11y,
      '@next/next': nextPlugin,
    },
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      'import/no-anonymous-default-export': 'warn',
      'react/no-unknown-property': 'off',
      'react/jsx-no-target-blank': 'off',
      'jsx-a11y/alt-text': ['warn', { elements: ['img'], img: ['Image'] }],
      'jsx-a11y/aria-props': 'warn',
      'jsx-a11y/aria-proptypes': 'warn',
      'jsx-a11y/aria-unsupported-elements': 'warn',
      'jsx-a11y/role-has-required-aria-props': 'warn',
      'jsx-a11y/role-supports-aria-props': 'warn',
    },
  },
  ...storybook.configs['flat/recommended'],
  {
    files: ['**/*.{js,jsx,mjs,ts,tsx,mts,cts}'],
    languageOptions: {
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
      '@typescript-eslint/await-thenable': 'error',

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
  shadcnLint,
  // Tests pass marker classes to check that a component forwards className.
  {
    files: ['src/**/*.test.tsx', 'src/**/__tests__/**/*.tsx'],
    rules: { 'shadcn/no-unknown-classes': ['error', { allow: [...GLOBAL_HOOK_CLASSES, 'custom-class', '*-marker'] }] },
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
