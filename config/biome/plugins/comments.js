import { ast } from '@biomejs/runtime/plugin'
import { createRule, FUNCTIONS } from './shared.js'

const MIN_DESCRIPTION_LENGTH = 10

const PROTECTED_RULES = [
  'lint/suspicious/noExplicitAny',
  'lint/plugin/complexity',
  'lint/plugin/maxLinesPerFunction',
  'lint/complexity/useMaxParams',
  'lint/nursery/noExcessiveNestedBlocks',
]

const JSDOC = /\/\*\*(?!\/)[\s\S]*?\*\//g
const USELESS_WORDS = ['a', 'an', 'our', 'i', 'in', 'of', 's', 'the']

/** The child of `node` that holds the text at `offset`, with the offset inside it, or undefined if none does. */
const findChildAt = (node, offset) => {
  let cursor = 0
  for (const child of node.childrenWithTokens()) {
    const start = node.text.indexOf(child.text, cursor)
    if (start >= offset) {
      return { child, offset: 0, isAfter: true }
    }
    if (offset < start + child.text.length) {
      return { child, offset: offset - start, isAfter: false }
    }
    cursor = start + child.text.length
  }
}

/** The outermost node that starts right after the comment at `offset`, or the node that the comment is in. */
const findNodeAfter = (root, offset) => {
  let node = root
  let position = offset
  for (;;) {
    const match = findChildAt(node, position)
    if (!match || !('children' in match.child)) {
      return node
    }
    node = match.child
    if (match.isAfter) {
      // A list has no code of its own, so its first element is what the comment is about.
      return node.kind.endsWith('_LIST') ? (node.children()[0] ?? node) : node
    }
    position = match.offset
  }
}

/**
 * Biome gives plugins no comment nodes, so these rules read the source text. A comment before the first token of
 * the file is not part of that text and is not checked.
 */
const createCommentRule = ({ name, pattern, check }) =>
  createRule({
    name,
    query: ast('JS_MODULE', 'JS_SCRIPT'),
    run(root, report) {
      for (const match of root.text.matchAll(pattern)) {
        const getNode = () => findNodeAfter(root, match.index)
        for (const message of check(match, getNode)) {
          report(getNode(), message)
        }
      }
    },
  })

export const banTsComment = createCommentRule({
  name: 'banTsComment',
  pattern: /(?:^|[\s{;,(])(?:\/\/\/?|\/\*)\s*@ts-(ignore|nocheck|expect-error)([^\n]*)/g,
  check: ([, directive, description]) => {
    if (directive !== 'expect-error') {
      return [`Do not use "@ts-${directive}" because it alters compilation errors.`]
    }
    return description.replace(/^[\s:-]+|\*\/.*$/g, '').trim().length < MIN_DESCRIPTION_LENGTH
      ? [`Include a description of at least ${MIN_DESCRIPTION_LENGTH} characters after "@ts-expect-error".`]
      : []
  },
})

export const noRestrictedIgnore = createCommentRule({
  name: 'noRestrictedIgnore',
  pattern: /(?:\/\/|\/\*)\s*biome-ignore(?:-all|-start)? ([\w/]+)/g,
  check: ([, category]) =>
    PROTECTED_RULES.some((rule) => rule === category || rule.startsWith(`${category}/`))
      ? [`Do not ignore '${category}': change the code instead.`]
      : [],
})

/** Reads the description and the tags of a JSDoc comment. */
const parseJsdoc = (comment) => {
  const text = comment.replace(/^\/\*\*|\*\/$/g, '').replace(/^[ \t]*\*[ \t]?/gm, '')
  const [description, ...tags] = text.split(/^\s*(?=@\w)/m)
  return {
    description,
    tags: tags.map((tag) => {
      const [, tagName, type, rest] = tag.match(/^@(\w+)[ \t]*(\{[^}]*\})?([\s\S]*)$/)
      const hasName = /^(param|arg|argument|prop|property|template|typedef|callback)$/.test(tagName)
      const [, name = '', tagDescription] = hasName ? rest.match(/^\s*(\[[^\]]*\]|[^\s]*)([\s\S]*)$/) : [, '', rest]
      return { tagName, type, name: name.replace(/^\[|[\]=].*$/g, ''), description: tagDescription }
    }),
  }
}

export const noJsdocTypes = createCommentRule({
  name: 'noJsdocTypes',
  pattern: JSDOC,
  check: ([comment]) =>
    parseJsdoc(comment)
      .tags.filter(({ tagName, type }) => type && /^(param|arg|argument|returns?|prop|property)$/.test(tagName))
      .map(({ tagName }) => `Types are not permitted on @${tagName}: TypeScript already declares them.`),
})

const splitWords = (text) =>
  text
    .replace(/[^\p{L}\p{N}_]+/gu, ' ')
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .toLowerCase()
    .split(' ')
    .filter(Boolean)

const repeatsName = (description, names) => {
  const known = new Set([...USELESS_WORDS, ...names.flatMap(splitWords)])
  const words = splitWords(description)
  return words.length > 0 && words.every((word) => known.has(word))
}

/** The declaration in an export, a variable statement or a member, if `node` is one. */
const getDeclaration = (node) => {
  let current = node
  while (current && !current.id && !current.name && !current.bindingIdentifier) {
    current = current.exportClause ?? current.declaration ?? current.declarators?.[0]
  }
  return current
}

const getNames = (node) => {
  const declaration = getDeclaration(node)
  const owner = node.ancestors().find((ancestor) => /CLASS|INTERFACE|TYPE_ALIAS/.test(ancestor.kind) && ancestor.id)
  return [(declaration?.id ?? declaration?.bindingIdentifier)?.text, declaration?.name?.text, owner?.id.text].filter(
    Boolean,
  )
}

export const informativeDocs = createCommentRule({
  name: 'informativeDocs',
  pattern: JSDOC,
  check: ([comment], getNode) => {
    const { description, tags } = parseJsdoc(comment)
    const names = getNames(getNode())
    const messages = tags
      .filter((tag) => tag.tagName !== 'example' && repeatsName(tag.description, [tag.name, ...names]))
      .map(({ tagName }) => `This @${tagName} description only repeats the name it describes.`)
    return repeatsName(description, names)
      ? [...messages, 'This description only repeats the name it describes.']
      : messages
  },
})

const getFunction = (node) => {
  const declaration = getDeclaration(node)
  return [declaration, declaration?.initializer?.expression, declaration?.value].find((item) => FUNCTIONS.has(item))
}

const getParameters = (node) => {
  const { parameters } = node
  if (!parameters) {
    return []
  }
  return (parameters.items ?? parameters.parameters ?? [parameters]).map((item) => item.binding ?? item)
}

export const checkParamNames = createCommentRule({
  name: 'checkParamNames',
  pattern: JSDOC,
  check: ([comment], getNode) => {
    const documented = parseJsdoc(comment)
      .tags.filter(({ tagName }) => /^(param|arg|argument)$/.test(tagName))
      .map(({ name }) => name)
    const target = documented.length > 0 && getFunction(getNode())
    if (!target) {
      return []
    }
    const parameters = getParameters(target)
    // A destructured parameter has no name of its own, so any documented name may stand for it.
    if (parameters.some(({ kind }) => /_PATTERN$/.test(kind))) {
      return []
    }
    const names = parameters.map(({ text }) => text.replace(/^\.\.\./, '').replace(/[?:=\s][\s\S]*$/, ''))
    const roots = documented.filter((name) => !name.includes('.'))
    const unknown = roots.filter((name) => !names.includes(name))
    const isDuplicated = new Set(documented).size !== documented.length
    const known = roots.filter((name) => names.includes(name))
    const isOutOfOrder = known.some((name, index) => index > 0 && names.indexOf(name) < names.indexOf(known[index - 1]))
    return [
      ...unknown.map((name) => `@param "${name}" does not match a parameter of the function.`),
      ...(isDuplicated ? ['A @param name is documented twice.'] : []),
      ...(isOutOfOrder ? ['The @param tags are not in the order of the parameters.'] : []),
    ]
  },
})
