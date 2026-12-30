import { ast } from '@biomejs/runtime/plugin'
import { createRule } from './shared.js'

/** Type-only re-exports are erased at build time, so only value re-exports count. */
export const noReexport = createRule({
  name: 'noReexport',
  query: ast('JS_EXPORT_FROM_CLAUSE', 'JS_EXPORT_NAMED_FROM_CLAUSE'),
  run(node, report) {
    const isTypeOnly =
      Boolean(node.typeToken) ||
      (node.kind === 'JS_EXPORT_NAMED_FROM_CLAUSE' && node.specifiers.every(({ typeToken }) => typeToken))
    if (!isTypeOnly) {
      report(node, 'Do not re-export from another module. Import the name from the file that declares it.')
    }
  },
})
