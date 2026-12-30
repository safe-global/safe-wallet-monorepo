import { ast, defineRule, nodeKinds, registerDiagnostic } from '@biomejs/runtime/plugin'

/**
 * Appends the rule's ID to each message: it is the name a `biome-ignore` comment needs, and Biome's JSON report
 * leaves it out, so scripts/lint.mjs reads it from here. `name` must equal the name of the export.
 */
export const createRule = ({ name, query, severity = 'error', run }) =>
  defineRule({
    query,
    run: (node, context) =>
      run(node, (target, message) => registerDiagnostic(target, severity, `${message} (lint/plugin/${name})`), context),
  })

const texts = new WeakMap()

/** The text of a file. Reading it from Biome is slow, and many rules need it. */
export const getText = (root) => {
  if (!texts.has(root)) {
    texts.set(root, root.text)
  }
  return texts.get(root)
}

/** A rule for rare code: it looks at the nodes only in a file whose text matches `mentions`, which is much faster. */
export const createRareRule = ({ kinds, mentions, semantic = false, run, ...rule }) => {
  const wanted = nodeKinds(...kinds)
  return createRule({
    ...rule,
    query: ast('JS_MODULE', 'JS_SCRIPT', { semantic }),
    run(root, report, context) {
      if (mentions.test(getText(root))) {
        root.descendants(wanted).forEach((node) => run(node, report, context))
      }
    },
  })
}

export const FUNCTION_KINDS = [
  'JS_ARROW_FUNCTION_EXPRESSION',
  'JS_CONSTRUCTOR_CLASS_MEMBER',
  'JS_FUNCTION_DECLARATION',
  'JS_FUNCTION_EXPORT_DEFAULT_DECLARATION',
  'JS_FUNCTION_EXPRESSION',
  'JS_GETTER_CLASS_MEMBER',
  'JS_GETTER_OBJECT_MEMBER',
  'JS_METHOD_CLASS_MEMBER',
  'JS_METHOD_OBJECT_MEMBER',
  'JS_SETTER_CLASS_MEMBER',
  'JS_SETTER_OBJECT_MEMBER',
]

export const FUNCTIONS = nodeKinds(...FUNCTION_KINDS)

const MODULE_SOURCES = nodeKinds('JS_MODULE_SOURCE')

export const unquote = (text = '') => text.replace(/^(['"`])([\s\S]*)\1$/, '$2')

export const lastSegment = (text = '') => text.slice(text.lastIndexOf('.') + 1)

export const getAttribute = (element, name) =>
  element.attributes.find((attribute) => attribute.kind === 'JSX_ATTRIBUTE' && attribute.name?.text === name)

/** The text of a string attribute, or undefined for any other expression. */
export const getStringAttribute = (element, name) => {
  const attribute = getAttribute(element, name)?.initializer?.value
  const value = attribute?.expression ?? attribute
  return /^(JSX_STRING|JS_STRING_LITERAL_EXPRESSION)$/.test(value?.kind) ? unquote(value.text) : undefined
}

export const getMember = (object, name) =>
  object.members.find((member) => 'name' in member && unquote(member.name?.text) === name)

/** The path of a static or dynamic import, or of a re-export. */
export const getImportPath = (node) => {
  if (node.kind !== 'JS_IMPORT_CALL_EXPRESSION') {
    return unquote(node.text)
  }
  const [source] = node.arguments?.args ?? []
  return source?.kind === 'JS_STRING_LITERAL_EXPRESSION' ? unquote(source.text) : undefined
}

/** The statement that imports from `source`, for a rule that applies only when a module is imported. */
export const findImport = (root, source) =>
  root
    .descendants(MODULE_SOURCES)
    .find((node) => unquote(node.text) === source && node.ancestors().some(({ kind }) => kind === 'JS_IMPORT'))

export const stripTypeCast = (expression) => {
  let current = expression
  while (current && /^(TS_(AS|SATISFIES|NON_NULL_ASSERTION)|JS_PARENTHESIZED)_EXPRESSION$/.test(current.kind)) {
    current = current.expression
  }
  return current
}

/** The parent of `node`, without the parentheses and the argument list around it. */
export const getEnclosing = (node) =>
  node.ancestors().find(({ kind }) => kind !== 'JS_PARENTHESIZED_EXPRESSION' && kind !== 'JS_CALL_ARGUMENT_LIST')

export const describeFunction = (node) => {
  const name = (node.id ?? node.name ?? node.parent?.parent?.id)?.text
  return name ? `Function '${name}'` : 'This function'
}
