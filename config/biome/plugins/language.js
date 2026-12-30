import { ast, nodeKinds } from '@biomejs/runtime/plugin'
import { createRareRule, createRule, FUNCTION_KINDS, unquote } from './shared.js'

const BINDINGS = nodeKinds('JS_IDENTIFIER_BINDING')
const RESTRICTED_NAMES = ['NaN', 'Infinity', 'undefined', 'eval', 'arguments']

const hasOnlyWhitespace = (block) => block.text.replace(/^\{|\}$/g, '').trim() === ''

/** Biome's noEmptyBlockStatements also rejects empty functions. */
export const noEmpty = createRule({
  name: 'noEmpty',
  query: ast('JS_BLOCK_STATEMENT', 'JS_SWITCH_STATEMENT', 'JS_STATIC_INITIALIZATION_BLOCK_CLASS_MEMBER'),
  run(node, report) {
    const isEmpty =
      node.kind === 'JS_SWITCH_STATEMENT'
        ? node.cases.length === 0
        : node.statements.length === 0 &&
          hasOnlyWhitespace(node.kind === 'JS_BLOCK_STATEMENT' ? node : { text: node.text.replace(/^static\s*/, '') })
    if (isEmpty) {
      report(node, 'Empty block statement.')
    }
  },
})

/** Biome's noShadowRestrictedNames covers every global, so it rejects a story named `Error`. */
export const noShadowRestrictedNames = createRareRule({
  name: 'noShadowRestrictedNames',
  kinds: ['JS_IDENTIFIER_BINDING'],
  mentions: /\b(?:NaN|Infinity|undefined|eval|arguments)\b/,
  run(node, report) {
    if (RESTRICTED_NAMES.includes(node.text)) {
      report(node, `Shadowing of global property '${node.text}'.`)
    }
  },
})

/** Biome's noAssignInExpressions also rejects assignments outside of conditions. */
export const noCondAssign = createRule({
  name: 'noCondAssign',
  query: ast(
    'JS_IF_STATEMENT',
    'JS_WHILE_STATEMENT',
    'JS_DO_WHILE_STATEMENT',
    'JS_FOR_STATEMENT',
    'JS_CONDITIONAL_EXPRESSION',
  ),
  run(node, report) {
    if (node.test?.kind === 'JS_ASSIGNMENT_EXPRESSION') {
      report(node.test, 'Expected a conditional expression and instead saw an assignment.')
    }
  },
})

export const noInvalidRegexp = createRareRule({
  name: 'noInvalidRegexp',
  kinds: ['JS_NEW_EXPRESSION', 'JS_CALL_EXPRESSION'],
  mentions: /\bRegExp\b/,
  run(node, report) {
    const [pattern, flags] = node.arguments?.args ?? []
    const isLiteral = (argument) => argument.kind === 'JS_STRING_LITERAL_EXPRESSION'
    if (node.callee?.text !== 'RegExp' || !pattern || ![pattern, flags].filter(Boolean).every(isLiteral)) {
      return
    }
    const readString = ({ text }) =>
      unquote(text).replace(/\\([\s\S])/g, (match, char) => (char === '\\' ? '\\' : match))
    try {
      new RegExp(readString(pattern), flags && readString(flags))
    } catch (error) {
      report(node, error.message)
    }
  },
})

/** Biome's useConsistentObjectDefinitions also requires the method shorthand. */
export const objectShorthand = createRule({
  name: 'objectShorthand',
  query: ast('JS_PROPERTY_OBJECT_MEMBER'),
  run(node, report) {
    if (node.value?.kind === 'JS_IDENTIFIER_EXPRESSION' && unquote(node.name?.text) === node.value.text) {
      report(node, 'Expected property shorthand.')
    }
  },
})

const isTypeOnly = (reference) =>
  reference
    .syntax()
    .ancestors()
    .find(({ kind }) => !/QUALIFIED_NAME/.test(kind))
    ?.kind.startsWith('TS_')

/** Biome's useImportType also rewrites `import { type A }`, which this repository allows. */
export const consistentTypeImports = createRule({
  name: 'consistentTypeImports',
  query: ast('JS_IMPORT', 'TS_IMPORT_TYPE', { semantic: true }),
  run(node, report, { model }) {
    if (node.kind === 'TS_IMPORT_TYPE') {
      report(node, '`import()` type annotations are forbidden.')
      return
    }
    if (/^import\s+type\b/.test(node.text)) {
      return
    }
    for (const name of node.descendants(BINDINGS).filter(({ parent }) => !parent?.typeToken)) {
      const references = model.asBinding(name)?.allReferences() ?? []
      if (references.length > 0 && references.every(isTypeOnly)) {
        report(name, `'${name.text}' is only used as a type: import it with "type".`)
      }
    }
  },
})

export const noNonNullAssertedNullishCoalescing = createRule({
  name: 'noNonNullAssertedNullishCoalescing',
  query: ast('JS_LOGICAL_EXPRESSION'),
  run(node, report) {
    if (node.operatorToken === '??' && node.left?.kind === 'TS_NON_NULL_ASSERTION_EXPRESSION') {
      report(node.left, 'The nullish coalescing operator is designed to handle null: do not assert non-null before it.')
    }
  },
})

/** Biome's noEmptyInterface accepts an empty interface that extends another one. noBannedTypes covers `{}`. */
export const noEmptyInterface = createRule({
  name: 'noEmptyInterface',
  query: ast('TS_INTERFACE_DECLARATION'),
  run(node, report) {
    if (node.members.length === 0 && (node.extendsClause?.types.length ?? 0) <= 1) {
      report(node, 'An interface that declares no members is the same as its supertype, or as `{}`.')
    }
  },
})

const isIgnoredParameter = (binding) =>
  binding.text.startsWith('_') ||
  binding.ancestors().some(({ kind }) => kind === 'TS_PROPERTY_PARAMETER') ||
  binding.parent?.parent?.children().some(({ kind }) => kind === 'JS_OBJECT_BINDING_PATTERN_REST')

/** Biome's noUnusedFunctionParameters also rejects an unused parameter that comes before a used one. */
export const noUnusedParameters = createRule({
  name: 'noUnusedParameters',
  query: ast(...FUNCTION_KINDS, { semantic: true }),
  run(node, report, { model }) {
    if (!node.body || !node.parameters) {
      return
    }
    const { parameters } = node
    const bindings = BINDINGS.has(parameters) ? [parameters] : parameters.descendants(BINDINGS)
    const own = bindings.filter((binding) => model.asBinding(binding)?.scope().syntax().text === node.text)
    const lastUsed = own.findLastIndex((binding) => model.asBinding(binding).allReads().length > 0)
    for (const binding of own.slice(lastUsed + 1)) {
      if (!isIgnoredParameter(binding)) {
        report(binding, `'${binding.text}' is defined but never used.`)
      }
    }
  },
})

const isWrittenOnceBesideDeclaration = (binding) => {
  const [write, ...otherWrites] = binding.allWrites()
  const assignment = write?.syntax().parent
  return (
    otherWrites.length === 0 &&
    assignment?.kind === 'JS_ASSIGNMENT_EXPRESSION' &&
    assignment.operatorToken === '=' &&
    assignment.parent?.kind === 'JS_EXPRESSION_STATEMENT' &&
    write.scope().syntax().text === binding.scope().syntax().text
  )
}

/** Biome's useConst accepts a variable that is assigned once after its declaration, or destructured beside a `let`. */
export const preferConst = createRule({
  name: 'preferConst',
  query: ast('JS_VARIABLE_DECLARATION', { semantic: true }),
  run(node, report, { model }) {
    if (node.kindToken !== 'let') {
      return
    }
    for (const declarator of node.declarators) {
      const names = BINDINGS.has(declarator.id) ? [declarator.id] : (declarator.id?.descendants(BINDINGS) ?? [])
      const isPattern = !BINDINGS.has(declarator.id)
      for (const name of names) {
        const binding = model.asBinding(name)
        const isConstant = declarator.initializer
          ? isPattern && binding?.allWrites().length === 0
          : binding && isWrittenOnceBesideDeclaration(binding)
        if (isConstant) {
          report(name, `'${name.text}' is never reassigned. Use 'const' instead.`)
        }
      }
    }
  },
})

const MAX_PARAMS = 5

/** Biome's useMaxParams misses a function type inside another type. */
export const maxParamsInTypes = createRule({
  name: 'maxParamsInTypes',
  query: ast('TS_FUNCTION_TYPE'),
  run(node, report) {
    const count = node.parameters?.items.length ?? 0
    if (count > MAX_PARAMS && node.parent?.kind !== 'TS_TYPE_ALIAS_DECLARATION') {
      report(node, `This function type has too many parameters (${count}). Maximum allowed is ${MAX_PARAMS}.`)
    }
  },
})

/** Biome's noConfusingVoidType accepts `void` as a type argument of a call. */
export const noVoidTypeArgument = createRareRule({
  name: 'noVoidTypeArgument',
  kinds: ['TS_VOID_TYPE'],
  mentions: /<[^>]*\bvoid\b/,
  run(node, report) {
    const typeArguments = node.ancestors().find(({ kind }) => !kind.endsWith('_LIST'))
    if (
      typeArguments?.kind === 'TS_TYPE_ARGUMENTS' &&
      /^JS_(CALL|TEMPLATE)_EXPRESSION$/.test(typeArguments.parent?.kind)
    ) {
      report(node, '`void` is only valid as a return type or as the type argument of a type.')
    }
  },
})

/** Biome's noPrototypeBuiltins also rejects `Object.prototype.hasOwnProperty.call()`. */
export const noPrototypeBuiltins = createRareRule({
  name: 'noPrototypeBuiltins',
  kinds: ['JS_CALL_EXPRESSION'],
  mentions: /hasOwnProperty|isPrototypeOf|propertyIsEnumerable/,
  run(node, report) {
    const method = node.callee?.member?.text
    if (/^(hasOwnProperty|isPrototypeOf|propertyIsEnumerable)$/.test(method)) {
      report(node, `Do not access Object.prototype method '${method}' from the target object.`)
    }
  },
})

const isDoubleNegation = (node) => node.operatorToken === '!' && node.argument?.operatorToken === '!'

const isBooleanContext = (node) => {
  const parent = node.ancestors().find(({ kind }) => !/^JS_(PARENTHESIZED_EXPRESSION|CALL_ARGUMENT_LIST)$/.test(kind))
  if (parent?.kind === 'JS_CALL_ARGUMENTS') {
    return parent.parent?.callee?.text === 'Boolean' && parent.args[0]?.text.includes(node.text)
  }
  return (parent?.kind === 'JS_UNARY_EXPRESSION' && parent.operatorToken === '!') || parent?.test?.text === node.text
}

/** Biome's noExtraBooleanCast also rejects a cast inside `&&` and `||`. */
export const noExtraBooleanCast = createRule({
  name: 'noExtraBooleanCast',
  query: ast('JS_UNARY_EXPRESSION', 'JS_CALL_EXPRESSION'),
  run(node, report) {
    const isCast = node.kind === 'JS_UNARY_EXPRESSION' ? isDoubleNegation(node) : node.callee?.text === 'Boolean'
    if (isCast && node.parent?.kind !== 'JS_CASE_CLAUSE' && isBooleanContext(node)) {
      report(node, 'Redundant boolean cast: the value is already used as a boolean.')
    }
  },
})

/** Biome's noUselessThisAlias accepts an alias that a nested function uses. */
export const noThisAlias = createRareRule({
  name: 'noThisAlias',
  kinds: ['JS_VARIABLE_DECLARATOR', 'JS_ASSIGNMENT_EXPRESSION'],
  mentions: /=\s*this\b/,
  run(node, report) {
    const isDeclaration = node.kind === 'JS_VARIABLE_DECLARATOR'
    const value = isDeclaration ? node.initializer?.expression : node.right
    const target = isDeclaration ? node.id : node.left
    if (value?.kind === 'JS_THIS_EXPRESSION' && /^JS_IDENTIFIER_(BINDING|ASSIGNMENT)$/.test(target?.kind)) {
      report(node, "Unexpected aliasing of 'this' to a local variable. Use an arrow function instead.")
    }
  },
})

const isPlainConstructor = (member) =>
  member.kind === 'JS_CONSTRUCTOR_CLASS_MEMBER' &&
  !/\b(public|private|protected|readonly)\b/.test(member.parameters?.text)

/** Biome's noStaticOnlyClass accepts a class that is empty or has only a constructor. */
export const noExtraneousClass = createRareRule({
  name: 'noExtraneousClass',
  kinds: ['JS_CLASS_DECLARATION', 'JS_CLASS_EXPRESSION', 'JS_CLASS_EXPORT_DEFAULT_DECLARATION'],
  mentions: /\bclass\b/,
  run(node, report) {
    if (!node.extendsClause && node.members.every(isPlainConstructor)) {
      report(node, 'Unexpected class without members: use a function or an object instead.')
    }
  },
})
