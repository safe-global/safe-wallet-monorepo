import { ast } from '@biomejs/runtime/plugin'
import { createRule, getStringAttribute } from './shared.js'

const COLOR_ATTRIBUTES = ['fill', 'stroke', 'color', 'stopColor', 'floodColor', 'lightingColor']
const COLOR = /^(#[\da-f]{3,8}|(rgba?|hsla?|hwb|oklch|oklab|lab|lch|color|color-mix)\((?!.*var\().*\)|[a-z]+)$/i
const KEYWORD = /^(currentcolor|none|inherit|transparent|initial|unset)$/i

/** Biome's noTailwindRawColors checks only class names. */
export const noRawColorAttributes = createRule({
  name: 'noRawColorAttributes',
  query: ast('JSX_OPENING_ELEMENT', 'JSX_SELF_CLOSING_ELEMENT'),
  run(node, report) {
    if (!/^[a-z]/.test(node.name?.text)) {
      return
    }
    for (const attribute of COLOR_ATTRIBUTES) {
      const value = getStringAttribute(node, attribute)?.trim() ?? ''
      if (COLOR.test(value) && !KEYWORD.test(value)) {
        report(node, `${attribute}="${value}" hardcodes a color. Use currentColor or var(--color-<token>).`)
      }
    }
  },
})
