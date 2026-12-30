import { ast } from '@biomejs/runtime/plugin'
import { createRule } from './shared.js'

const NODE_GLOBALS =
  /^(Buffer|URL|URLSearchParams|clearImmediate|clearInterval|clearTimeout|console|crypto|fetch|global|globalThis|navigator|performance|process|queueMicrotask|setImmediate|setInterval|setTimeout|structuredClone)$/

/** Biome's noRedeclare does not know the globals of the runtime. A CommonJS file declares its names beside them. */
export const noBuiltinRedeclare = createRule({
  name: 'noBuiltinRedeclare',
  query: ast('JS_IDENTIFIER_BINDING', { semantic: true }),
  run(node, report, { model }) {
    if (NODE_GLOBALS.test(node.text) && /^JS_(SCRIPT|MODULE)$/.test(model.asBinding(node)?.scope().syntax().kind)) {
      report(node, `'${node.text}' is already defined as a built-in global variable.`)
    }
  },
})
