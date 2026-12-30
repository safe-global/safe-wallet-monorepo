import { ast } from '@biomejs/runtime/plugin'
import { createRareRule, createRule, FUNCTIONS, getEnclosing, lastSegment, unquote } from './shared.js'

const HOOK = /^use([A-Z]\w*)?$/

const getFunctionName = (node) => {
  const owner = getEnclosing(node)
  const names = {
    JS_INITIALIZER_CLAUSE: owner?.parent?.id,
    JS_PROPERTY_OBJECT_MEMBER: owner?.name,
    JS_ASSIGNMENT_EXPRESSION: owner?.left,
  }
  const name = node.id ?? node.name ?? names[owner?.kind]
  return name && lastSegment(unquote(name.text))
}

/** Biome's useHookAtTopLevel accepts a hook in an async function, and in one that is neither a component nor a hook. */
export const hookOwner = createRareRule({
  name: 'hookOwner',
  kinds: ['JS_CALL_EXPRESSION'],
  mentions: /\buse(?:[A-Z]|\b)/,
  run(node, report) {
    if (!HOOK.test(node.callee?.text.replace(/^React\./, ''))) {
      return
    }
    const owner = node.ancestors().find((ancestor) => FUNCTIONS.has(ancestor))
    const name = owner && getFunctionName(owner)
    if (!name) {
      return
    }
    if (!HOOK.test(name) && !/^_*[A-Z]/.test(name)) {
      report(node, `Hook "${node.callee.text}" is called in "${name}", which is neither a component nor a hook.`)
    } else if (owner.asyncToken) {
      report(node, `Hook "${node.callee.text}" cannot be called in an async function.`)
    }
  },
})
