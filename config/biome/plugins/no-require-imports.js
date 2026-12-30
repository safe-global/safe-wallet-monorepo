import { ast } from '@biomejs/runtime/plugin'
import { createRareRule, createRule } from './shared.js'

/** Biome's noCommonJs also rejects module.exports, which the CommonJS config files need. */
export const noRequireImports = createRareRule({
  name: 'noRequireImports',
  kinds: ['JS_CALL_EXPRESSION', 'TS_EXTERNAL_MODULE_REFERENCE'],
  mentions: /\brequire\b/,
  semantic: true,
  run(node, report, { model }) {
    const callee = node.callee
    const isRequire =
      node.kind === 'TS_EXTERNAL_MODULE_REFERENCE' ||
      (callee?.text === 'require' && (!callee.name || !model.binding(callee.name)))
    if (isRequire) {
      report(node, 'A `require()` style import is forbidden.')
    }
  },
})
