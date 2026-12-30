import { ast, nodeKinds } from '@biomejs/runtime/plugin'
import { createRule, describeFunction, FUNCTIONS } from './shared.js'

const MAX_COMPLEXITY = 8

const BRANCHES = nodeKinds(
  'JS_CASE_CLAUSE',
  'JS_CATCH_CLAUSE',
  'JS_CONDITIONAL_EXPRESSION',
  'JS_DO_WHILE_STATEMENT',
  'JS_FOR_IN_STATEMENT',
  'JS_FOR_OF_STATEMENT',
  'JS_FOR_STATEMENT',
  'JS_IF_STATEMENT',
  'JS_LOGICAL_EXPRESSION',
  'JS_WHILE_STATEMENT',
)
const OPTIONAL_CHAINS = nodeKinds(
  'JS_CALL_EXPRESSION',
  'JS_COMPUTED_MEMBER_EXPRESSION',
  'JS_STATIC_MEMBER_EXPRESSION',
  'JS_COMPUTED_MEMBER_ASSIGNMENT',
  'JS_STATIC_MEMBER_ASSIGNMENT',
)
const ASSIGNMENTS = nodeKinds('JS_ASSIGNMENT_EXPRESSION')
const DEFAULT_VALUES = nodeKinds('JS_INITIALIZER_CLAUSE')
const SCOPES = FUNCTIONS.union(nodeKinds('JS_PROPERTY_CLASS_MEMBER', 'JS_STATIC_INITIALIZATION_BLOCK_CLASS_MEMBER'))
const COUNTED = SCOPES.union(BRANCHES).union(OPTIONAL_CHAINS).union(ASSIGNMENTS).union(DEFAULT_VALUES)

// An initializer of a variable or a class field always runs; one of a parameter or a pattern is a branch.
const isDefaultValue = (node) => !/^(JS_VARIABLE_DECLARATOR|JS_PROPERTY_CLASS_MEMBER|TS_)/.test(node.parent?.kind ?? '')

const isBranch = (node) => {
  if (OPTIONAL_CHAINS.has(node)) {
    return (node.optionalChainToken ?? node.operatorToken) === '?.'
  }
  if (ASSIGNMENTS.has(node)) {
    return /^(&&|\|\||\?\?)=$/.test(node.operatorToken)
  }
  return DEFAULT_VALUES.has(node) ? isDefaultValue(node) : true
}

/** Cyclomatic complexity, counted like the classic variant of ESLint's `complexity`. */
export const complexity = createRule({
  name: 'complexity',
  query: ast('JS_MODULE', 'JS_SCRIPT'),
  run(root, report) {
    const scopes = [{ count: 1 }]
    root.walk(
      COUNTED,
      (node) => {
        if (SCOPES.has(node)) {
          scopes.push({ count: 1 })
        } else if (isBranch(node)) {
          scopes[scopes.length - 1].count++
        }
      },
      (node) => {
        if (!SCOPES.has(node)) {
          return
        }
        const { count } = scopes.pop()
        if (count > MAX_COMPLEXITY) {
          report(node, `${describeFunction(node)} has a complexity of ${count}. Maximum allowed is ${MAX_COMPLEXITY}.`)
        }
      },
    )
  },
})
