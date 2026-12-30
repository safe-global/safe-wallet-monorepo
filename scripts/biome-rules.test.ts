import { spawnSync } from 'child_process'
import { cpSync, globSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import os from 'os'
import path from 'path'

const REPO_ROOT = path.resolve(__dirname, '..')
const BIOME = path.join(REPO_ROOT, 'node_modules/@biomejs/biome/bin/biome')

const branches = (count: number) =>
  Array.from({ length: count }, (_, index) => `if (a === ${index}) { b() }`).join('\n')
const lines = (count: number, line: string) => Array(count).fill(line).join('\n')

const WEB = 'apps/web/src/components'
const FEATURE = 'apps/web/src/features/swap'
const STORY = `${WEB}/Button.stories.tsx`
const MOBILE = 'apps/mobile/src'
const VIEWS = 'packages/views/src'
const PAGES = 'apps/web/src/pages'

const META = 'export default { title: "Button" }\n'

type RuleCase = { rule: string; file: string; invalid: string; valid: string }

const CASES: RuleCase[] = [
  {
    rule: 'complexity',
    file: `${WEB}/a.ts`,
    invalid: `export function run(a: number, b: () => void) { ${branches(8)} }`,
    valid: `export function run(a: number, b: () => void) { ${branches(7)} }`,
  },
  {
    rule: 'complexity',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (a = 1, b?: any) => b?.c?.d ?? b?.e() ?? (a && b[a]) ?? b?.f',
    valid: 'export const run = (a = 1, b?: any) => [a, () => b?.c?.d ?? b?.e(), () => (a && b[a]) ?? b?.f]',
  },
  {
    rule: 'maxLinesPerFunction',
    file: `${WEB}/a.ts`,
    invalid: `export function run() {\n${lines(99, 'run()')}\n}`,
    valid: `export function run() {\n${lines(98, 'run()')}\n${lines(9, '// note')}\n${lines(9, '')}\n}`,
  },
  {
    rule: 'banTsComment',
    file: `${WEB}/a.ts`,
    invalid: 'const a = 1\n// @ts-expect-error\nexport const b: string = a',
    valid: 'const a = 1\n// @ts-expect-error the types of the mock differ\nexport const b: string = a',
  },
  {
    rule: 'banTsComment',
    file: `${WEB}/a.ts`,
    invalid: 'const a = 1\n// @ts-ignore the types of the mock differ\nexport const b: string = a',
    valid: 'const a = 1\n// the @ts-ignore directive is not used here\nexport const b = a',
  },
  {
    rule: 'banTsComment',
    file: `${WEB}/a.ts`,
    invalid: 'const a = 1\n/** @ts-ignore */\nexport const b: string = a',
    valid: 'const a = 1\n/** @ts-expect-error the types of the mock differ */\nexport const b: string = a',
  },
  {
    rule: 'noJsdocTypes',
    file: `${WEB}/a.ts`,
    invalid: 'const a = 1\n/** @param {string} id sent to the server */\nexport const b = (id: string) => id + a',
    valid: 'const a = 1\n/** @param id sent to the server */\nexport const b = (id: string) => id + a',
  },
  {
    rule: 'informativeDocs',
    file: `${WEB}/a.ts`,
    invalid: 'const a = 1\n/** The user name. */\nexport const userName = a',
    valid: 'const a = 1\n/** Falls back to the address. */\nexport const userName = a',
  },
  {
    rule: 'informativeDocs',
    file: `${WEB}/a.ts`,
    invalid: 'export const a = { retries /** Retries */: 3 }',
    valid: 'export const a = { retries /** Counts from zero */: 3 }',
  },
  {
    rule: 'informativeDocs',
    file: `${WEB}/a.ts`,
    invalid: 'const a = 1\n/** The user name. */\nexport type UserName = typeof a',
    valid: 'const a = 1\n/** Falls back to the address. */\nexport type UserName = typeof a',
  },
  {
    rule: 'checkParamNames',
    file: `${WEB}/a.ts`,
    invalid: 'const a = 1\n/** @param nmae shown in the header */\nexport const b = (name: string) => name + a',
    valid: 'const a = 1\n/** @param name shown in the header */\nexport const b = (name: string) => name + a',
  },
  {
    rule: 'noRequireImports',
    file: `${WEB}/a.ts`,
    invalid: "export const fs = require('fs')",
    valid: "import fs from 'fs'\nexport { fs }",
  },
  {
    rule: 'noEmpty',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (a: () => void) => { try { a() } catch {} }',
    valid:
      'export const run = (a: () => void) => { try { a() } catch { /* offline */ } }\nexport const noop = () => {}',
  },
  {
    rule: 'noShadowRestrictedNames',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (undefined: string) => undefined',
    valid: 'export const Error = 1',
  },
  {
    rule: 'noCondAssign',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (a: number) => { if (a = 1) { return a } }',
    valid: 'export const run = (a: number, b: () => void) => { b(); return (a = 1) }',
  },
  {
    rule: 'noInvalidRegexp',
    file: `${WEB}/a.ts`,
    invalid: "export const a = new RegExp('[')",
    valid: "export const a = new RegExp('^[a-z]+$', 'i')",
  },
  {
    rule: 'objectShorthand',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (a: number) => ({ a: a })',
    valid: 'export const run = (a: number) => ({ a, b: function () {} })',
  },
  {
    rule: 'consistentTypeImports',
    file: `${WEB}/a.ts`,
    invalid: "import { Safe } from './safe'\nexport const run = (a: Safe) => a",
    valid: "import { type Safe, load } from './safe'\nexport const run = (a: Safe) => load(a)",
  },
  {
    rule: 'noNonNullAssertedNullishCoalescing',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (a?: number) => a! ?? 1',
    valid: 'export const run = (a?: number) => a ?? 1',
  },
  {
    rule: 'noEmptyInterface',
    file: `${WEB}/a.ts`,
    invalid: 'export interface Props extends Base {}\ninterface Base { a: string }',
    valid: 'export interface Props extends Base { b: string }\ninterface Base { a: string }',
  },
  {
    rule: 'noUnusedParameters',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (first: number, second: number) => first',
    valid: 'export const run = (first: number, second: number, _third: number) => second',
  },
  {
    rule: 'preferConst',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = () => { let a: number; a = 1; return a }',
    valid: 'export const run = (b: boolean) => { let a: number; if (b) { a = 1 } else { a = 2 } return a }',
  },
  {
    rule: 'preferConst',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (o: any) => { let { a, b } = o; a = 1; return [a, b] }',
    valid: 'export const run = (o: any) => { let { a, b } = o; a = 1; b = 2; return [a, b] }',
  },
  {
    rule: 'maxParamsInTypes',
    file: `${WEB}/a.ts`,
    invalid: 'export type Run = { run: (a: 1, b: 1, c: 1, d: 1, e: 1, f: 1) => void }',
    valid: 'export type Run = { run: (a: 1, b: 1, c: 1, d: 1, e: 1) => void }',
  },
  {
    rule: 'noThisAlias',
    file: `${WEB}/a.ts`,
    invalid: 'export function run(this: any) { const self = this; return function () { return self.n } }',
    valid: 'export function run(this: any) { const { n } = this; return () => this.a + n }',
  },
  {
    rule: 'noThisAlias',
    file: `${WEB}/a.ts`,
    invalid: 'export function run(this: any) { const self = /* old */ this; return self }',
    valid: 'export function run(this: any) { return /* old */ this }',
  },
  {
    rule: 'noExtraneousClass',
    file: `${WEB}/a.ts`,
    invalid: 'export class Empty {}',
    valid: 'export class Failure extends Error {}\nexport class Point { constructor(public x: number) {} }',
  },
  {
    rule: 'noExtraneousClass',
    file: `${WEB}/a.d.ts`,
    invalid: 'declare class A {}',
    valid: 'declare class A { a: string }',
  },
  {
    rule: 'hookOwner',
    file: `${WEB}/a.tsx`,
    invalid: 'export const column = { render: () => useRouter() }',
    valid: 'export const steps = { Render: () => useRouter(), useStep: () => useRouter() }',
  },
  {
    rule: 'hookOwner',
    file: `${WEB}/a.tsx`,
    invalid: 'export async function Panel() { useRouter() }',
    valid: 'export function Panel() { useRouter() }\nit("loads", async () => { useRouter() })',
  },
  {
    rule: 'arrayType',
    file: `${MOBILE}/a.ts`,
    invalid: 'export type A = Array<string | number>',
    valid:
      'export type A = (string | number)[]\nexport type B = Set<string | number>\nexport interface Items extends Array<string | number> { total: number }\nexport declare class List implements Array<string | number> { a: 1 }',
  },
  {
    rule: 'noInferrableConstType',
    file: `${MOBILE}/a.ts`,
    invalid: 'export const a: number = 5',
    valid:
      'export const a = 5\nexport const b: number = Math.max(1, 2)\nexport const c: string | number = 5\nexport const run = (d: any) => { const e: boolean = !d && d.e; const f: number = Number(d) || d.f; return [e, f] }',
  },
  {
    rule: 'noRawColorAttributes',
    file: `${VIEWS}/a.tsx`,
    invalid: 'export const A = () => <path fill="#121312" />',
    valid: 'export const A = () => <path fill="currentColor" stroke="var(--color-border)" />',
  },
  {
    rule: 'noVoidTypeArgument',
    file: `${WEB}/a.ts`,
    invalid: 'export const a = jest.fn<void, []>()',
    valid: 'export const a = new Promise<void>(() => {})',
  },
  {
    rule: 'noVoidTypeArgument',
    file: `${WEB}/a.ts`,
    invalid: 'export const a = build.query<Entity<Chain>, void>({})',
    valid: 'export const a = build.query<Entity<Chain>, undefined>({})',
  },
  {
    rule: 'noPrototypeBuiltins',
    file: `${WEB}/a.ts`,
    invalid: "export const run = (a: object) => a.hasOwnProperty('b')",
    valid: "export const run = (a: object) => Object.prototype.hasOwnProperty.call(a, 'b')",
  },
  {
    rule: 'noExtraBooleanCast',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (a: any) => (!!a ? 1 : 2)',
    valid: 'export const run = (a: any, b: any) => (!!a && !!b ? 1 : 2)',
  },
  {
    rule: 'hookOwner',
    file: `${WEB}/a.tsx`,
    invalid: 'export const renderItem = () => useRouter()',
    valid: 'export const useItem = () => useRouter()\nexport const mock = () => useRouterSpy.mockReturnValue(1)',
  },
  {
    rule: 'noBuiltinRedeclare',
    file: 'apps/web/scripts/a.cjs',
    invalid: "const crypto = require('crypto')\ncrypto.a()",
    valid: "const nodeCrypto = require('crypto')\nnodeCrypto.a()",
  },
  {
    rule: 'unnecessaryDependencies',
    file: `${WEB}/a.ts`,
    invalid: 'export const useSum = (a: number, b: number) => useMemo(() => a + 1, [a, b])',
    valid: 'export const useSum = (a: number, b: number) => { useEffect(() => track(a), [a, b]) }',
  },
  {
    rule: 'noHtmlLinkForPages',
    file: `${WEB}/a.tsx`,
    invalid: "export const A = () => <a href={'/home'}>Home</a>",
    valid: "export const A = () => <a href={'https://safe.global/home'}>Home</a>",
  },
  {
    rule: 'noUnescapedEntities',
    file: `${WEB}/a.tsx`,
    invalid: "export const A = () => <p>Don't</p>",
    valid: 'export const A = () => <p>Don&apos;t</p>',
  },
  {
    rule: 'displayName',
    file: `${WEB}/a.tsx`,
    invalid: 'export default () => <p>Safe</p>',
    valid: 'const A = memo(() => <p>Safe</p>)\nexport default A',
  },
  {
    rule: 'noDeprecatedReact',
    file: `${WEB}/a.tsx`,
    invalid: 'export const run = (a: any) => ReactDOM.render(a)',
    valid: 'export const run = (a: any) => root.render(a)',
  },
  {
    rule: 'noRemovedReactMethods',
    file: `${WEB}/a.tsx`,
    invalid: 'export const run = (a: any) => ReactDOM.findDOMNode(a)',
    valid: 'export const run = (a: any) => a.current',
  },
  {
    rule: 'requireRenderReturn',
    file: `${WEB}/a.tsx`,
    invalid: 'export class A extends React.Component { render() { track() } }',
    valid: 'export class A extends React.Component { render() { return null } }',
  },
  {
    rule: 'requireRenderReturn',
    file: `${WEB}/a.tsx`,
    invalid: 'export class A extends /* old */ Component { render() { track() } }',
    valid: 'export class A extends /* old */ Component { render() { return null } }',
  },
  {
    rule: 'jsxCurlyBracePresence',
    file: `${WEB}/a.tsx`,
    invalid: "export const A = () => <p title={'Safe'}>x</p>",
    valid: 'export const A = () => <p title="Safe">x{\' · \'}y</p>',
  },
  {
    rule: 'classLiteralPropertyStyle',
    file: `${MOBILE}/a.ts`,
    invalid: "export class A { get name() { return 'a' } }",
    valid: "export class A { readonly name = 'a' }",
  },
  {
    rule: 'consistentGenericConstructors',
    file: `${MOBILE}/a.ts`,
    invalid: 'export const a: Map<string, number> = new Map()',
    valid: 'export const a = new Map<string, number>()',
  },
  {
    rule: 'consistentIndexedObjectStyle',
    file: `${MOBILE}/a.ts`,
    invalid: 'export type A = { [key: string]: number }',
    valid: 'export type A = Record<string, number>\nexport type Tree = { [key: string]: Tree }',
  },
  {
    rule: 'consistentTypeAssertions',
    file: `${MOBILE}/a.ts`,
    invalid: 'export const run = (a: unknown) => <string>a',
    valid: 'export const run = (a: unknown) => a as string',
  },
  {
    rule: 'noConfusingNonNullAssertion',
    file: `${MOBILE}/a.ts`,
    invalid: 'export const run = (a?: number) => a! == 1',
    valid: 'export const run = (a?: number) => (a ?? 0) == 1',
  },
  {
    rule: 'designSystemClassName',
    file: `${VIEWS}/a.tsx`,
    invalid: "export const A = () => <Button className={cn('w-full', wide && 'px-4')} />",
    valid: 'export const A = () => <Button className="w-full mt-2" icon={<i className="px-4" />} />',
  },
  {
    rule: 'noReexport',
    file: `${FEATURE}/a.ts`,
    invalid: "export { a } from './b'",
    valid: "export type { A } from './b'",
  },
  {
    rule: 'featurePublicImports',
    file: `${WEB}/a.ts`,
    invalid: "import { a } from '@/features/swap/hooks/a'\nexport const b = a()",
    valid: "import { a } from '@/features/swap/public/hooks/a'\nexport const b = a()",
  },
  {
    rule: 'featurePublicImports',
    file: `${FEATURE}/hooks/a.ts`,
    invalid: "export const load = () => import('../../bridge/hooks/b')",
    valid: "export const load = () => import('../../bridge/public/hooks/b')",
  },
  {
    rule: 'featurePublicImports',
    file: `${FEATURE}/hooks/a.ts`,
    invalid: "import { b } from '../../bridge/hooks/b'\nexport const c = b()",
    valid: "import { b } from '../components/b'\nexport const c = b()",
  },
  {
    rule: 'safeLinkSpaceId',
    file: `${WEB}/a.tsx`,
    invalid: 'export const run = (safe: string) => ({ query: { safe } })',
    valid: 'export const run = (safe: string, spaceId: string) => ({ query: { safe, spaceId } })',
  },
  {
    rule: 'safeLinkSpaceId',
    file: `${WEB}/a.tsx`,
    invalid: 'export const run = (safe?: string) => { const query = safe ? { safe } : {}; return query }',
    valid: 'export const run = (safe: string, rest: object) => { const query = { ...rest, safe }; return query }',
  },
  {
    rule: 'seedFakerInStoryData',
    file: `${WEB}/a.storyData.ts`,
    invalid: "import { faker } from '@faker-js/faker'\nexport const name = faker.person.firstName()",
    valid: "import { faker } from '@faker-js/faker'\nfaker.seed(1)\nexport const name = faker.person.firstName()",
  },
  {
    rule: 'noTestDataInStories',
    file: STORY,
    invalid: `import { a } from './Button.testData'\n${META}export const Default = { args: a }`,
    valid: `import { a } from './Button.storyData'\n${META}export const Default = { args: a }`,
  },
  {
    rule: 'noAssignModuleVariable',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = () => { const module = 1; return module }',
    valid: 'export const run = () => { const mod = 1; return mod }',
  },
  {
    rule: 'noCssTags',
    file: `${WEB}/a.tsx`,
    invalid: 'export const A = () => <link rel="stylesheet" href="/a.css" />',
    valid: 'export const A = () => <link rel="icon" href="/a.png" />',
  },
  {
    rule: 'noDuplicateHead',
    file: `${PAGES}/_document.tsx`,
    invalid: "import { Head } from 'next/document'\nexport const A = () => <Html><Head></Head><Head></Head></Html>",
    valid: "import { Head } from 'next/document'\nexport const A = () => <Html><Head></Head></Html>",
  },
  {
    rule: 'noScriptComponentInHead',
    file: `${WEB}/a.tsx`,
    invalid: "import Head from 'next/head'\nexport const A = () => <Head><Script /></Head>",
    valid: "import Head from 'next/head'\nexport const A = () => <><Head><meta /></Head><Script /></>",
  },
  {
    rule: 'noTitleInDocumentHead',
    file: `${PAGES}/_document.tsx`,
    invalid: "import { Head } from 'next/document'\nexport const A = () => <Head><title>Safe</title></Head>",
    valid: "import { Head } from 'next/document'\nexport const A = () => <Head><meta /></Head>",
  },
  {
    rule: 'noStyledJsxInDocument',
    file: `${PAGES}/_document.tsx`,
    invalid: 'export const A = () => <style jsx>{css}</style>',
    valid: 'export const A = () => <style>{css}</style>',
  },
  {
    rule: 'noHtmlLinkForPages',
    file: `${WEB}/a.tsx`,
    invalid: 'export const A = () => <a href="/home">Home</a>',
    valid: 'export const A = () => <a href="/logo.svg">Logo</a>',
  },
  {
    rule: 'noLocationAssignRelativeDestination',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (safe: string) => { window.location.href = `/home?safe=${safe}` }',
    valid: "export const run = () => { window.location.assign('https://safe.global') }",
  },
  {
    rule: 'noNextTypos',
    file: `${PAGES}/home.tsx`,
    invalid: 'export const getStaticProp = () => ({})',
    valid: 'export const getStaticProps = () => ({})',
  },
  {
    rule: 'noAnonymousDefaultExport',
    file: `${WEB}/a.ts`,
    invalid: 'export default { a: 1 }',
    valid: 'const a = { a: 1 }\nexport default a',
  },
  {
    rule: 'awaitInteractions',
    file: STORY,
    invalid: `import { userEvent } from 'storybook/test'\n${META}export const A = { play: async () => { userEvent.click(b) } }`,
    valid: `import { userEvent } from 'storybook/test'\n${META}export const A = { play: async () => { await userEvent.click(b) } }`,
  },
  {
    rule: 'contextInPlayFunction',
    file: STORY,
    invalid: `${META}export const A = { play: async ({ canvas }) => { await B.play({ canvas }) } }`,
    valid: `${META}export const A = { play: async (context) => { await B.play(context) } }`,
  },
  {
    rule: 'storyDefaultExport',
    file: STORY,
    invalid: 'export const Default = {}',
    valid: `${META}export const Default = {}`,
  },
  {
    rule: 'storyExports',
    file: STORY,
    invalid: "export default { title: 'A', excludeStories: ['data'] }\nexport const data = {}",
    valid: "export default { title: 'A', excludeStories: ['data'] }\nexport const data = {}\nexport const Default = {}",
  },
  {
    rule: 'hierarchySeparator',
    file: STORY,
    invalid: "export default { title: 'UI|Button' }\nexport const Default = {}",
    valid: "export default { title: 'UI/Button' }\nexport const Default = {}",
  },
  {
    rule: 'noRedundantStoryName',
    file: STORY,
    invalid: `${META}export const WithIcon = { name: 'With Icon' }`,
    valid: `${META}export const WithIcon = { name: 'Icon on the left' }`,
  },
  {
    rule: 'pascalCaseStory',
    file: STORY,
    invalid: `${META}export const withIcon = {}`,
    valid: `${META}export const WithIcon = {}`,
  },
  {
    rule: 'useStorybookExpect',
    file: STORY,
    invalid: `${META}export const A = { play: async () => { await expect(1).toBe(1) } }`,
    valid: `import { expect } from 'storybook/test'\n${META}export const A = { play: async () => { await expect(1).toBe(1) } }`,
  },
  {
    rule: 'useStorybookTestingLibrary',
    file: STORY,
    invalid: `import { screen } from '@testing-library/react'\n${META}export const A = { args: screen }`,
    valid: `import { screen } from 'storybook/test'\n${META}export const A = { args: screen }`,
  },
]

const NATIVE_CASES: RuleCase[] = [
  {
    rule: 'lint/suspicious/noUselessEscapeInString',
    file: `${WEB}/a.ts`,
    invalid: "export const a = 'a\\-b'",
    valid: "export const a = 'a\\nb'",
  },
  {
    rule: 'lint/style/noRestrictedImports',
    file: `${WEB}/a.ts`,
    invalid: "import type { NextPage } from 'next'\nexport type Page = NextPage",
    valid: "import type { NextConfig } from 'next'\nexport type Config = NextConfig",
  },
  {
    rule: 'lint/style/noRestrictedImports',
    file: `${WEB}/a.ts`,
    invalid: "import dynamic from 'next/dynamic'\nexport const load = dynamic()",
    valid: "import dynamic from '@/utils/dynamic'\nexport const load = dynamic()",
  },
  {
    rule: 'lint/style/noRestrictedImports',
    file: `${VIEWS}/a.ts`,
    invalid: "import { a } from '@/utils/a'\nexport const b = a()",
    valid: "import { a } from '@safe-global/utils/a'\nexport const b = a()",
  },
  {
    rule: 'lint/style/noRestrictedImports',
    file: `${VIEWS}/a.ts`,
    invalid: "import { a } from '../../../apps/web/src/utils/a'\nexport const b = a()",
    valid: "import { a } from './a'\nexport const b = a()",
  },
  {
    rule: 'lint/nursery/noJsRestrictedProperties',
    file: `${WEB}/a.test.ts`,
    invalid: 'jest.useRealTimers()',
    valid: 'jest.useFakeTimers()',
  },
  {
    rule: 'lint/nursery/noTailwindRawColors',
    file: `${VIEWS}/a.tsx`,
    invalid: 'export const A = () => <p className="text-red-500">x</p>',
    valid: 'export const A = () => <p className="text-primary">x</p>',
  },
  {
    rule: 'lint/nursery/noExcessiveNestedBlocks',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (a: any) => { if (a) { for (const b of a) { if (b) { while (b.c) { b.d() } } } } }',
    valid: 'export const run = (a: any) => { if (a) { for (const b of a) { if (b) { b.d() } } } }',
  },
  {
    rule: 'lint/complexity/useMaxParams',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (a: 1, b: 1, c: 1, d: 1, e: 1, f: 1) => [a, b, c, d, e, f]',
    valid: 'export const run = (a: 1, b: 1, c: 1, d: 1, e: 1) => [a, b, c, d, e]',
  },
  {
    rule: 'lint/correctness/noUndeclaredVariables',
    file: 'apps/web/scripts/a.js',
    invalid: 'missing()',
    valid: 'console.log(process.cwd(), window.location, fetch)',
  },
  {
    rule: 'lint/suspicious/noFocusedTests',
    file: `${WEB}/a.test.ts`,
    invalid: "it.only('works', () => {})",
    valid: "it('works', () => {})",
  },
  {
    rule: 'lint/correctness/useExhaustiveDependencies',
    file: `${WEB}/a.ts`,
    invalid: 'export const useName = (id: string) => useAsync(() => load(id), [])',
    valid: 'export const useName = (id: string) => useAsync(() => load(id), [id])',
  },
  {
    rule: 'lint/correctness/useExhaustiveDependencies',
    file: `${WEB}/a.ts`,
    invalid: 'export const useName = (id: string) => useAsyncDeepCompare(() => load(id), [])',
    valid: 'export const useName = (id: string) => useAsyncDeepCompare(() => load(id), [id])',
  },
  {
    rule: 'lint/style/useBlockStatements',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (a: any) => { if (a) a() }',
    valid: 'export const run = (a: any) => { if (a) { a() } }',
  },
  {
    rule: 'lint/correctness/noUnusedVariables',
    file: `${WEB}/a.ts`,
    invalid: 'export const run = (a: any) => { const { b, c } = a; return b }',
    valid: 'export const run = (a: any) => { const { b, ...rest } = a; const _c = 1; return rest }',
  },
  {
    rule: 'lint/suspicious/noConsole',
    file: 'apps/tx-builder/src/a.ts',
    invalid: "console.log('a')",
    valid: "console.info('a')",
  },
  {
    rule: 'lint/style/useConsistentArrayType',
    file: `${MOBILE}/a.ts`,
    invalid: 'export type A = Array<string>',
    valid: 'export type A = string[]',
  },
]

const ALL_CASES = [...CASES, ...NATIVE_CASES].map((ruleCase, index) => ({ ...ruleCase, index }))

const PUBLIC = `${FEATURE}/public`
const PUBLIC_LAYOUT = {
  invalid: [`${PUBLIC}/hooks/index.ts`, `${PUBLIC}/loader.ts`, `${PUBLIC}/lib/a.ts`],
  valid: [`${PUBLIC}/types.ts`, `${PUBLIC}/hooks/useSwap.ts`],
}

const OUT_OF_SCOPE = [
  { rule: 'complexity', file: `${WEB}/scope.js`, source: CASES[0].invalid.replace(/: [^,)]+(?=[,)] )/g, '') },
  { rule: 'maxLinesPerFunction', file: `${WEB}/scope.test.ts`, source: CASES[2].invalid },
  { rule: 'noRequireImports', file: 'apps/web/scope.cjs', source: "const fs = require('fs')\nfs.a()" },
  { rule: 'noRequireImports', file: `${MOBILE}/scope.ts`, source: "export const a = require('./a.png')" },
  { rule: 'noUnescapedEntities', file: `${MOBILE}/scope.tsx`, source: "export const A = () => <Text>Don't</Text>" },
  { rule: 'safeLinkSpaceId', file: `${WEB}/scope-link.test.ts`, source: 'export const a = { query: { safe: 1 } }' },
  {
    rule: 'hookOwner',
    file: `${WEB}/scope.stories.tsx`,
    source: 'export const Default = { render: () => useRouter() }',
  },
  { rule: 'noReexport', file: `${WEB}/scope-export.ts`, source: "export { a } from './b'" },
]

/** Lints the sources as if they were files of this repository, and returns the rules reported for each. */
const lint = (sources: Record<string, string>): Record<string, string[]> => {
  const project = mkdtempSync(path.join(os.tmpdir(), 'biome-rules-'))
  try {
    for (const config of [
      'biome.jsonc',
      'config/biome',
      ...globSync('{apps,packages}/*/biome.jsonc', { cwd: REPO_ROOT }),
    ]) {
      cpSync(path.join(REPO_ROOT, config), path.join(project, config), { recursive: true })
    }
    for (const [file, source] of Object.entries({ ...sources, '.gitignore': 'node_modules' })) {
      mkdirSync(path.dirname(path.join(project, file)), { recursive: true })
      writeFileSync(path.join(project, file), source)
    }
    const { stdout, stderr } = spawnSync(
      process.execPath,
      [BIOME, 'lint', 'apps', 'packages', '--reporter=json', '--max-diagnostics=none'],
      { cwd: project, encoding: 'utf-8', maxBuffer: 2 ** 26 },
    )
    const report = stdout.split('\n').find((line) => line.startsWith('{"summary"'))
    if (!report) {
      throw new Error(`Biome did not produce a report: ${stderr}`)
    }
    const rules: Record<string, string[]> = {}
    for (const { message, category, location } of JSON.parse(report).diagnostics) {
      const rule = message.match(/\(lint\/plugin\/(\w+)\)$/)?.[1] ?? category
      rules[location.path] = [...(rules[location.path] ?? []), rule]
    }
    return rules
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
}

const placeCase = ({ file }: RuleCase, index: number, kind: 'valid' | 'invalid') => {
  const { dir, base } = path.posix.parse(file)
  // Next's document rules depend on the exact file name, and the feature rules on the folder depth.
  return base.startsWith('_') ? `apps/web/case${index}${kind}/src/pages/${base}` : `${dir}/${index}-${kind}-${base}`
}

describe('Biome rules', () => {
  let reported: Record<string, string[]>

  beforeAll(() => {
    const sources = ALL_CASES.flatMap(({ index, ...ruleCase }) => [
      [placeCase(ruleCase, index, 'valid'), ruleCase.valid],
      [placeCase(ruleCase, index, 'invalid'), ruleCase.invalid],
    ])
    const layout = [...PUBLIC_LAYOUT.valid, ...PUBLIC_LAYOUT.invalid].map((file) => [file, 'export const a = 1'])
    const outOfScope = OUT_OF_SCOPE.map(({ file, source }) => [file, source])
    reported = lint(Object.fromEntries([...sources, ...layout, ...outOfScope]))
  }, 60_000)

  it.each(ALL_CASES)('$rule rejects the invalid code of case $index', ({ index, ...ruleCase }) => {
    expect(reported[placeCase(ruleCase, index, 'invalid')] ?? []).toContain(ruleCase.rule)
  })

  it.each(ALL_CASES)('$rule accepts the valid code of case $index', ({ index, ...ruleCase }) => {
    expect(reported[placeCase(ruleCase, index, 'valid')] ?? []).not.toContain(ruleCase.rule)
  })

  it.each(PUBLIC_LAYOUT.invalid)('featurePublicLayout rejects %s', (file) => {
    expect(reported[file]).toContain('featurePublicLayout')
  })

  it.each(PUBLIC_LAYOUT.valid)('featurePublicLayout accepts %s', (file) => {
    expect(reported[file] ?? []).not.toContain('featurePublicLayout')
  })

  it.each(OUT_OF_SCOPE)('$rule does not apply to $file', ({ rule, file }) => {
    expect(reported[file] ?? []).not.toContain(rule)
  })
})
