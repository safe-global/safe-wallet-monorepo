import { ast, nodeKinds } from '@biomejs/runtime/plugin'
import { createRule, unquote } from './shared.js'

const IMPORTS = nodeKinds('JS_IMPORT')
const SOURCES = nodeKinds('JS_MODULE_SOURCE')
const CALLS = nodeKinds('JS_CALL_EXPRESSION')

const getImportSources = (root) => root.descendants(IMPORTS).flatMap((node) => [...node.descendants(SOURCES)])

/** Faker continues one shared sequence, so story data is the same in every run only if the file seeds it first. */
export const seedFakerInStoryData = createRule({
  name: 'seedFakerInStoryData',
  query: ast('JS_MODULE'),
  run(root, report) {
    const source = getImportSources(root).find(({ text }) => /faker|builders/.test(text))
    if (source && !root.descendants(CALLS).some(({ callee }) => callee?.text === 'faker.seed')) {
      report(source, 'Story data must be the same in every run: call faker.seed(<number>) after the imports.')
    }
  },
})

export const noTestDataInStories = createRule({
  name: 'noTestDataInStories',
  query: ast('JS_MODULE'),
  run(root, report) {
    for (const source of getImportSources(root).filter(({ text }) => unquote(text).endsWith('.testData'))) {
      report(
        source,
        'testData files may be random and are for tests only. Move the data a story needs to a .storyData.ts file.',
      )
    }
  },
})
