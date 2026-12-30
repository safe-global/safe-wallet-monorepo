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

const COMPLEX_ELEMENT =
  /^TS_(UNION|INTERSECTION|FUNCTION|CONSTRUCTOR|CONDITIONAL|TYPE_OPERATOR|OBJECT|INFER|TYPEOF|MAPPED)_TYPE$|^TS_TYPE_OPERATOR_TYPE$/

/** Biome's useConsistentArrayType accepts `Array<T>` when T is more than a name. */
export const arrayType = createRule({
  name: 'arrayType',
  query: ast('TS_REFERENCE_TYPE'),
  run(node, report) {
    const [element] = node.typeArguments?.args ?? node.typeArguments?.children()[0]?.children() ?? []
    if (/^(Readonly)?Array$/.test(node.name?.text) && COMPLEX_ELEMENT.test(element?.kind)) {
      report(node, `Array type using '${node.name.text}<T>' is forbidden. Use 'T[]' instead.`)
    }
  },
})

const INFERRED_VALUES = {
  bigint: /^(-?\d+n|BigInt\(.*\))$/s,
  boolean: /^(true|false|!.*|Boolean\(.*\))$/s,
  null: /^null$/,
  number: /^([-+]?([\d.][\w.]*|Infinity|NaN)|Number\(.*\))$/s,
  RegExp: /^(\/.*\/\w*|(new )?RegExp\(.*\))$/s,
  string: /^(String\(.*\)|'[^']*'|"[^"]*"|`[^`]*`)$/s,
  symbol: /^Symbol\(.*\)$/s,
  undefined: /^(undefined|void .*)$/s,
}

/** Biome's noInferrableTypes skips `const`. */
export const noInferrableConstType = createRule({
  name: 'noInferrableConstType',
  query: ast('JS_VARIABLE_DECLARATION'),
  run(node, report) {
    for (const { variableAnnotation, initializer } of node.kindToken === 'const' ? [...node.declarators] : []) {
      const type = variableAnnotation?.ty?.text
      if (Object.hasOwn(INFERRED_VALUES, type) && INFERRED_VALUES[type].test(initializer?.expression?.text)) {
        report(variableAnnotation, `Type ${type} is trivially inferred from the value, remove the annotation.`)
      }
    }
  },
})
