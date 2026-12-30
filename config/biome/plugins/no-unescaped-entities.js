import { ast } from '@biomejs/runtime/plugin'
import { createRule } from './shared.js'

const UNESCAPED = { '>': '&gt;', '"': '&quot;', "'": '&apos;', '}': '&#125;' }

export const noUnescapedEntities = createRule({
  name: 'noUnescapedEntities',
  query: ast('JSX_TEXT'),
  run(node, report) {
    for (const character of node.text) {
      if (UNESCAPED[character]) {
        report(node, `\`${character}\` can be escaped with \`${UNESCAPED[character]}\`.`)
      }
    }
  },
})
