import { ast, nodeKinds } from '@biomejs/runtime/plugin'
import { createRule, getMember, lastSegment, stripTypeCast, unquote } from './shared.js'

const EXPORTS = nodeKinds('JS_EXPORT')
const IMPORTS = nodeKinds('JS_IMPORT')
const SOURCES = nodeKinds('JS_MODULE_SOURCE')
const DECLARATORS = nodeKinds('JS_VARIABLE_DECLARATOR')

const AWAITED_FUNCTIONS =
  /^(waitFor|waitForElementToBeRemoved|wait|waitForElement|waitForDomChange|userEvent|play|findBy.*)$/
const STORYBOOK_TEST = /^(storybook\/test|@storybook\/(test|jest))$/

const getDefaultExport = (root) =>
  root.descendants(EXPORTS).find(({ exportClause }) => /DEFAULT/.test(exportClause?.kind))

/** The object that describes the stories: the default export itself, or the variable that it names. */
const getMeta = (root) => {
  const exported = stripTypeCast(getDefaultExport(root)?.exportClause?.expression)
  const value =
    exported?.kind === 'JS_IDENTIFIER_EXPRESSION'
      ? root.descendants(DECLARATORS).find(({ id }) => id?.text === exported.text)?.initializer?.expression
      : exported
  const meta = stripTypeCast(value)
  return meta?.kind === 'JS_OBJECT_EXPRESSION' ? meta : undefined
}

const getExportedDeclarators = (root) =>
  root.descendants(EXPORTS).flatMap(({ exportClause }) => exportClause?.declaration?.declarators ?? [])

const getExportNames = (root) =>
  [
    ...getExportedDeclarators(root).map(({ id }) => id?.text),
    ...root
      .descendants(EXPORTS)
      .flatMap(({ exportClause }) => [
        exportClause?.kind === 'JS_FUNCTION_DECLARATION' ? exportClause.id?.text : undefined,
        ...(exportClause?.specifiers ?? []).map((item) => (item.exportAs ?? item.exportedName ?? item).text),
      ]),
  ].filter(Boolean)

/** Tells which exports are stories, given the includeStories and excludeStories of the meta object. */
const createStoryFilter = (meta) => {
  const readFilter = (name) => {
    const value = meta && getMember(meta, name)?.value
    if (value?.kind === 'JS_ARRAY_EXPRESSION') {
      const names = value.elements.map(({ text }) => unquote(text))
      return (story) => names.includes(story)
    }
    if (value?.kind === 'JS_REGEX_LITERAL_EXPRESSION') {
      const [, pattern, flags] = value.text.match(/^\/([\s\S]*)\/(\w*)$/)
      return (story) => new RegExp(pattern, flags).test(story)
    }
  }
  const isIncluded = readFilter('includeStories')
  const isExcluded = readFilter('excludeStories')
  return (story) =>
    !/^(__esModule|__namedExportsOrder)$/.test(story) && (isIncluded?.(story) ?? true) && !isExcluded?.(story)
}

const usesStoriesOf = (root) => root.descendants(IMPORTS).some(({ text }) => /\bstoriesOf\b/.test(text))

const getInteraction = ({ callee }) => {
  if (callee?.kind === 'JS_IDENTIFIER_EXPRESSION') {
    return AWAITED_FUNCTIONS.test(callee.text) ? callee.text : undefined
  }
  const member = callee && stripTypeCast(callee)
  if (member?.kind !== 'JS_STATIC_MEMBER_EXPRESSION') {
    return undefined
  }
  const isAssertion = member.object?.kind === 'JS_CALL_EXPRESSION' && member.object.callee?.text === 'expect'
  return (
    [member.object?.text, member.member?.text].find((name) => AWAITED_FUNCTIONS.test(name)) ??
    (isAssertion ? member.member?.text : undefined)
  )
}

const isHandedOver = ({ parent }) =>
  /^JS_(AWAIT_EXPRESSION|ARROW_FUNCTION_EXPRESSION|RETURN_STATEMENT)$/.test(parent?.kind) ||
  parent?.parent?.kind === 'JS_AWAIT_EXPRESSION'

export const awaitInteractions = createRule({
  name: 'awaitInteractions',
  query: ast('JS_CALL_EXPRESSION'),
  run(node, report) {
    const interaction = getInteraction(node)
    const root = interaction && !isHandedOver(node) && node.ancestors().at(-1)
    const isFromStorybook = root && root.descendants(SOURCES).some(({ text }) => STORYBOOK_TEST.test(unquote(text)))
    if (isFromStorybook) {
      report(node, `Interaction should be awaited: ${interaction}`)
    }
  },
})

const getContextName = (node) => {
  const story = node.ancestors().find(({ kind }) => kind === 'JS_ARROW_FUNCTION_EXPRESSION')
  const [parameter] = story?.parameters?.items ?? []
  const binding = parameter?.binding ?? story?.parameters
  if (binding?.kind !== 'JS_OBJECT_BINDING_PATTERN') {
    return binding?.text
  }
  const names = binding.properties.map(({ text }) => text)
  return names.includes('context') ? 'context' : names.find((name) => name.startsWith('...'))?.slice(3)
}

export const contextInPlayFunction = createRule({
  name: 'contextInPlayFunction',
  query: ast('JS_CALL_EXPRESSION'),
  run(node, report) {
    const callee = stripTypeCast(node.callee)
    if (callee?.kind !== 'JS_STATIC_MEMBER_EXPRESSION' || callee.member?.text !== 'play') {
      return
    }
    const [argument] = node.arguments?.args ?? []
    const context = getContextName(node)
    const isPassed =
      Boolean(context) &&
      (argument?.text === context || argument?.members?.some(({ text }) => text === `...${context}`))
    if (!isPassed) {
      report(node, 'Pass a context when invoking play function of another story')
    }
  },
})

export const storyDefaultExport = createRule({
  name: 'storyDefaultExport',
  query: ast('JS_MODULE'),
  run(root, report) {
    const isFactoryStyle = root
      .descendants(DECLARATORS)
      .some(({ initializer }) => lastSegment(initializer?.expression?.callee?.text) === 'meta')
    if (!getDefaultExport(root) && !isFactoryStyle && !usesStoriesOf(root)) {
      report(root, 'The file should have a default export.')
    }
  },
})

export const storyExports = createRule({
  name: 'storyExports',
  query: ast('JS_MODULE'),
  run(root, report) {
    const meta = getMeta(root)
    if (meta && !usesStoriesOf(root) && !getExportNames(root).some(createStoryFilter(meta))) {
      report(meta, 'The file should have at least one story export')
    }
  },
})

export const hierarchySeparator = createRule({
  name: 'hierarchySeparator',
  severity: 'warning',
  query: ast('JS_MODULE'),
  run(root, report) {
    const meta = getMeta(root)
    const title = meta && getMember(meta, 'title')
    if (title?.value?.kind === 'JS_STRING_LITERAL_EXPRESSION' && title.value.text.includes('|')) {
      report(title, `Deprecated hierarchy separator in title property: ${title.value.text}.`)
    }
  },
})

/** Must match how Storybook derives a story name from its export. */
const toStartCase = (text) =>
  text
    .replace(/[_\-.]/g, ' ')
    .replace(/([^\n])([A-Z])([a-z])/g, '$1 $2$3')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([a-z])([0-9])/gi, '$1 $2')
    .replace(/([0-9])([a-z])/gi, '$1 $2')
    .replace(/(\s|^)(\w)/g, (match, space, letter) => space + letter.toUpperCase())
    .replace(/ +/g, ' ')
    .trim()

export const noRedundantStoryName = createRule({
  name: 'noRedundantStoryName',
  severity: 'warning',
  query: ast('JS_MODULE'),
  run(root, report) {
    for (const { id, initializer } of getExportedDeclarators(root)) {
      const story = initializer?.expression
      const name = story?.kind === 'JS_OBJECT_EXPRESSION' && (getMember(story, 'name') ?? getMember(story, 'storyName'))
      if (name && unquote(name.value?.text) === toStartCase(id.text)) {
        report(name, 'Named exports should not use the name annotation if it is redundant to the export name.')
      }
    }
  },
})

export const pascalCaseStory = createRule({
  name: 'pascalCaseStory',
  severity: 'warning',
  query: ast('JS_MODULE'),
  run(root, report) {
    const isStory = createStoryFilter(getMeta(root))
    for (const { id } of usesStoriesOf(root) ? [] : getExportedDeclarators(root)) {
      const isNamed = id?.kind === 'JS_IDENTIFIER_BINDING' && !id.text.startsWith('_') && isStory(id.text)
      if (isNamed && !/^[A-Z]+([a-z0-9]?)+/.test(id.text)) {
        report(id, `The story should use PascalCase notation: ${id.text}`)
      }
    }
  },
})

export const useStorybookExpect = createRule({
  name: 'useStorybookExpect',
  query: ast('JS_CALL_EXPRESSION', { semantic: true }),
  run(node, report, { model }) {
    if (node.callee?.text !== 'expect') {
      return
    }
    const declaration = node.callee.name && model.binding(node.callee.name)?.syntax()
    const source = declaration
      ?.ancestors()
      .find(({ kind }) => kind === 'JS_IMPORT')
      ?.descendants(SOURCES)[0]
    if (!STORYBOOK_TEST.test(unquote(source?.text))) {
      report(
        node,
        'Do not use global expect directly in the story. You should import it from `storybook/test` instead.',
      )
    }
  },
})

export const useStorybookTestingLibrary = createRule({
  name: 'useStorybookTestingLibrary',
  query: ast('JS_MODULE'),
  run(root, report) {
    for (const source of root.descendants(IMPORTS).flatMap((node) => [...node.descendants(SOURCES)])) {
      if (source.text.includes('@testing-library')) {
        report(source, `Do not use ${source.text} directly in the story. Import from \`storybook/test\` instead.`)
      }
    }
  },
})
