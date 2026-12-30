import { ast } from '@biomejs/runtime/plugin'
import { createRule, getMember } from './shared.js'

const MESSAGE =
  'A Safe link must keep `spaceId`: use `useSafeLinkQuery()`, or wrap the query in `withSpaceId(query, spaceId)`. If the link must leave the Workspace, add `// biome-ignore lint/plugin/safeLinkSpaceId: <reason>`.'

const losesSpaceId = (node) =>
  node?.kind === 'JS_OBJECT_EXPRESSION' &&
  Boolean(getMember(node, 'safe')) &&
  !getMember(node, 'spaceId') &&
  !node.members.some(({ kind }) => kind === 'JS_SPREAD')

/** A Safe link without `spaceId` opens the Safe outside the Workspace of the current page. */
export const safeLinkSpaceId = createRule({
  name: 'safeLinkSpaceId',
  query: ast('JS_PROPERTY_OBJECT_MEMBER', 'JS_VARIABLE_DECLARATOR'),
  run(node, report) {
    if ((node.name ?? node.id)?.text !== 'query') {
      return
    }
    const value = node.value ?? node.initializer?.expression
    const candidates = value?.kind === 'JS_CONDITIONAL_EXPRESSION' ? [value.consequent, value.alternate] : [value]
    for (const candidate of candidates.filter(losesSpaceId)) {
      report(candidate, MESSAGE)
    }
  },
})
