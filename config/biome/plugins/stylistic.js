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
