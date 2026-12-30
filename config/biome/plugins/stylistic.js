import { ast } from '@biomejs/runtime/plugin'
import { createRule, stripTypeCast } from './shared.js'

const LITERAL = /^JS_(STRING|NUMBER|BOOLEAN|NULL|BIGINT|REGEX)_LITERAL_EXPRESSION$/

export const classLiteralPropertyStyle = createRule({
  name: 'classLiteralPropertyStyle',
  query: ast('JS_GETTER_CLASS_MEMBER'),
  run(node, report) {
    const [statement] = node.body?.statements ?? []
    const isLiteral = statement?.kind === 'JS_RETURN_STATEMENT' && LITERAL.test(statement.argument?.kind)
    if (isLiteral) {
      report(node, 'Literals should be exposed using readonly fields.')
    }
  },
})

export const consistentGenericConstructors = createRule({
  name: 'consistentGenericConstructors',
  query: ast('JS_VARIABLE_DECLARATOR', 'JS_PROPERTY_CLASS_MEMBER'),
  run(node, report) {
    const annotation = node.variableAnnotation ?? node.propertyAnnotation
    const type = annotation?.ty
    const value = (node.initializer ?? node.value)?.expression
    if (
      type?.kind === 'TS_REFERENCE_TYPE' &&
      type.typeArguments &&
      value?.kind === 'JS_NEW_EXPRESSION' &&
      !value.typeArguments &&
      value.callee?.text === type.name?.text
    ) {
      report(node, 'The generic type arguments should be specified as part of the constructor type arguments.')
    }
  },
})

export const consistentIndexedObjectStyle = createRule({
  name: 'consistentIndexedObjectStyle',
  query: ast('TS_INDEX_SIGNATURE_TYPE_MEMBER'),
  run(node, report) {
    const owner = node.ancestors().find(({ kind }) => kind !== 'TS_TYPE_MEMBER_LIST')
    const declaration = owner?.kind === 'TS_INTERFACE_DECLARATION' ? owner : owner?.parent
    const name = (declaration?.id ?? declaration?.bindingIdentifier)?.text
    // A type that refers to itself cannot be written as a Record.
    const isRecursive = Boolean(name) && new RegExp(`\\b${name}\\b`).test(node.text)
    if (owner?.members?.length === 1 && !owner.extendsClause && !isRecursive) {
      report(owner, 'A record is preferred over an index signature.')
    }
  },
})

export const consistentTypeAssertions = createRule({
  name: 'consistentTypeAssertions',
  query: ast('TS_TYPE_ASSERTION_EXPRESSION'),
  run(node, report) {
    if (node.ty?.text !== 'const') {
      report(node, `Use 'as ${node.ty?.text}' instead of '<${node.ty?.text}>'.`)
    }
  },
})

export const noConfusingNonNullAssertion = createRule({
  name: 'noConfusingNonNullAssertion',
  query: ast('JS_BINARY_EXPRESSION', 'JS_ASSIGNMENT_EXPRESSION', 'JS_IN_EXPRESSION', 'JS_INSTANCEOF_EXPRESSION'),
  run(node, report) {
    const left = node.left ?? node.property
    const operator = node.operatorToken
    const isConfusing = !operator || ['=', '==', '==='].includes(operator)
    if (isConfusing && left && stripTypeCast(left) !== left && left.text.endsWith('!')) {
      report(left, 'Confusing combination of a non-null assertion and an operator.')
    }
  },
})

const COMPLEX_ELEMENT = /^TS_(UNION|INTERSECTION|FUNCTION|CONSTRUCTOR|CONDITIONAL|TYPE_OPERATOR|OBJECT|MAPPED)_TYPE$/

/** Biome's useConsistentArrayType accepts `Array<T>` when T is more than a name. */
export const arrayType = createRule({
  name: 'arrayType',
  query: ast('TS_REFERENCE_TYPE'),
  run(node, report) {
    const [element] = node.typeArguments?.children()[0]?.children() ?? []
    const owner = node.ancestors().find(({ kind }) => !kind.endsWith('_LIST'))
    const isHeritage = /_(EXTENDS|IMPLEMENTS)_CLAUSE$/.test(owner?.kind)
    if (/^(Readonly)?Array$/.test(node.name?.text) && COMPLEX_ELEMENT.test(element?.kind) && !isHeritage) {
      report(node, `Array type using '${node.name.text}<T>' is forbidden. Use 'T[]' instead.`)
    }
  },
})

const LITERAL_TYPES = {
  JS_BIGINT_LITERAL_EXPRESSION: 'bigint',
  JS_BOOLEAN_LITERAL_EXPRESSION: 'boolean',
  JS_NULL_LITERAL_EXPRESSION: 'null',
  JS_NUMBER_LITERAL_EXPRESSION: 'number',
  JS_REGEX_LITERAL_EXPRESSION: 'RegExp',
  JS_STRING_LITERAL_EXPRESSION: 'string',
  JS_TEMPLATE_EXPRESSION: 'string',
}
const CONVERTERS = {
  BigInt: 'bigint',
  Boolean: 'boolean',
  Number: 'number',
  RegExp: 'RegExp',
  String: 'string',
  Symbol: 'symbol',
}
const NAMED_VALUES = { Infinity: 'number', NaN: 'number', undefined: 'undefined' }
const UNARY_TYPES = { '!': 'boolean', void: 'undefined' }

/** The type that TypeScript infers from a value, or undefined when that takes more than a look at the value. */
const inferType = (value) => {
  if (value?.kind === 'JS_UNARY_EXPRESSION') {
    const isSigned = value.operatorToken === '-' || value.operatorToken === '+'
    return isSigned ? inferType(value.argument) : UNARY_TYPES[value.operatorToken]
  }
  if (value?.kind === 'JS_CALL_EXPRESSION' || value?.kind === 'JS_NEW_EXPRESSION') {
    return CONVERTERS[value.callee?.text]
  }
  if (value?.kind === 'JS_IDENTIFIER_EXPRESSION') {
    return NAMED_VALUES[value.text]
  }
  return value?.tag ? undefined : LITERAL_TYPES[value?.kind]
}

/** Biome's noInferrableTypes skips `const`. */
export const noInferrableConstType = createRule({
  name: 'noInferrableConstType',
  query: ast('JS_VARIABLE_DECLARATION'),
  run(node, report) {
    for (const { variableAnnotation, initializer } of node.kindToken === 'const' ? [...node.declarators] : []) {
      const type = variableAnnotation?.ty?.text
      if (type && type === inferType(initializer?.expression)) {
        report(variableAnnotation, `Type ${type} is trivially inferred from the value, remove the annotation.`)
      }
    }
  },
})
