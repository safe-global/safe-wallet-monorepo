import { ast } from '@biomejs/runtime/plugin'
import { createRule, describeFunction, FUNCTION_KINDS } from './shared.js'

const MAX_LINES = 100

const countCodeLines = (text) => {
  let isInComment = false
  return text.split('\n').filter((line) => {
    const code = line.trim()
    const startsInComment = isInComment || code.startsWith('/*')
    if (startsInComment) {
      isInComment = !code.includes('*/')
      return !isInComment && !code.endsWith('*/')
    }
    return code !== '' && !code.startsWith('//')
  }).length
}

const isImmediatelyInvoked = (node) =>
  node.parent?.kind === 'JS_PARENTHESIZED_EXPRESSION' && node.parent.parent?.kind === 'JS_CALL_EXPRESSION'

/** Biome's noExcessiveLinesPerFunction cannot skip comments and counts only the body. */
export const maxLinesPerFunction = createRule({
  name: 'maxLinesPerFunction',
  query: ast(...FUNCTION_KINDS),
  run(node, report) {
    const lines = countCodeLines(node.text)
    if (lines > MAX_LINES && !isImmediatelyInvoked(node)) {
      report(node, `${describeFunction(node)} has too many lines (${lines}). Maximum allowed is ${MAX_LINES}.`)
    }
  },
})
