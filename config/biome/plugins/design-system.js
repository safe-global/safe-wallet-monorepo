import { ast, nodeKinds } from '@biomejs/runtime/plugin'
import { createRule, getAttribute, unquote } from './shared.js'

const STRINGS = nodeKinds('JSX_STRING', 'JS_STRING_LITERAL_EXPRESSION', 'JS_LITERAL_MEMBER_NAME')

const ESCAPE_HATCH = 'Escape hatch: `// biome-ignore lint/plugin/designSystemClassName: <reason>`.'
const LAYOUT_ONLY = '`className` is layout-only (w-*, margins, flex/grid).'

const matchUtilities = (utilities) => new RegExp(`(?:^|\\s)(?:${utilities})`)

// Each component owns these utilities through its props, so `className` must not override them.
const BUTTON = matchUtilities('h-|px-|py-|text-(?:xs|sm|base|lg)|rounded-|bg-')
const CARD = matchUtilities('h-|p-|px-|py-|pt-|pb-|pl-|pr-|gap-|text-(?:xs|sm|base|lg)|rounded-|bg-|border|shadow-')
const INPUT = matchUtilities('h-|px-|py-|text-(?:xs|sm|base|lg)|rounded-|bg-|border')
const BADGE = matchUtilities('h-|px-|py-|text-(?:xs|sm|base|lg)|text-\\[|rounded-|bg-|border')
const DIALOG = matchUtilities('p-|px-|py-|pt-|pb-|gap-|max-w-|w-\\[|rounded-|bg-|border|shadow-')

const guard = (utilities, elements, getMessage) =>
  elements.map((element) => [element, { utilities, message: getMessage(element) }])

const GUARDS = new Map([
  ...guard(
    BUTTON,
    ['Button'],
    () =>
      `Don't set size/skin utilities (h-*, px-*/py-*, text-xs|sm|base|lg, rounded-*, bg-*) on <Button> — use a \`size\`/\`variant\` prop. See the UI/Button story and apps/web/AGENTS.md; add a variant/size to components/ui/button.tsx if none fits. ${ESCAPE_HATCH}`,
  ),
  ...guard(
    BUTTON,
    ['SubmitButton', 'ActionButton'],
    (element) =>
      `${element} is a closed preset and takes no styling className — use \`fullWidth\` for layout, or the primitive <Button> for a genuine one-off.`,
  ),
  ...guard(
    BUTTON,
    ['SelectTrigger'],
    () =>
      `Don't set size/skin utilities (h-*, px-*/py-*, text-xs|sm|base|lg, rounded-*, bg-*) on <SelectTrigger> — use \`size\` ('sm'|'default'|'lg' — match the height of the button/field on the same row) / \`variant\` ('default'|'ghost'). See the UI/Select story; add a variant to components/ui/select.tsx if none fits. ${ESCAPE_HATCH}`,
  ),
  ...guard(
    CARD,
    ['Card', 'CardHeader', 'CardContent', 'CardFooter', 'CardTitle', 'CardDescription', 'CardAction'],
    (element) =>
      `Don't set spacing/surface/radius utilities (gap-*, p-*/px-*/py-*, rounded-*, bg-*, border, shadow-*, text-xs|sm|base|lg) on <${element}> — use the \`size\` ('sm'|'default'|'lg'|'none'), \`variant\` ('outlined'|'muted'), and \`radius\` props. ${LAYOUT_ONLY} See the UI/Card story; add a variant/size to components/ui/card.tsx if none fits. ${ESCAPE_HATCH}`,
  ),
  ...guard(
    CARD,
    ['SettingsCard'],
    () =>
      `SettingsCard is a Card preset — pass layout-only \`className\` (w-*, margins, flex/grid), not spacing/surface/radius utilities. Use \`contentClassName\` for the body or the primitive <Card> for a one-off. ${ESCAPE_HATCH}`,
  ),
  ...guard(
    CARD,
    ['SpaceSettingsSection', 'TxCard'],
    (element) =>
      `${element} is a Card preset — pass layout-only \`className\`, not spacing/surface/radius utilities. ${ESCAPE_HATCH}`,
  ),
  ...guard(
    INPUT,
    [
      'Input',
      'InputGroup',
      'InputGroupInput',
      'InputGroupAddon',
      'InputGroupText',
      'InputGroupTextarea',
      'InputGroupButton',
    ],
    (element) =>
      `Don't set height/skin utilities (h-*, px-*/py-*, text-xs|sm|base|lg, rounded-*, bg-*, border) on <${element}> — use \`inputSize\` ('sm'|'default'|'lg'|'hero', plus 'heroWrap' on InputGroup for a hero-height control whose content wraps — match the height of the button on the same row) / \`variant\` ('default'|'surface', plus 'search'|'outline' on InputGroup). ${LAYOUT_ONLY} See the UI/Input story; add a variant to components/ui/input.tsx if none fits. ${ESCAPE_HATCH}`,
  ),
  ...guard(
    INPUT,
    ['SearchInput'],
    () =>
      `SearchInput is the shared search preset — pass layout-only \`className\` (w-*, margins), not height/skin utilities. Use \`inputSize\`/\`variant\`, or the primitive <InputGroup> for a one-off. ${ESCAPE_HATCH}`,
  ),
  ...guard(
    INPUT,
    ['SearchField'],
    () =>
      `SearchField is a search preset (being retired for <SearchInput>) — pass layout-only \`className\`, not height/skin utilities. ${ESCAPE_HATCH}`,
  ),
  ...guard(
    INPUT,
    ['NumberField', 'NameInput'],
    (element) =>
      `${element} forwards styling to its Input — pass \`inputSize\`/\`variant\`, not height/skin utilities via \`className\`. ${ESCAPE_HATCH}`,
  ),
  ...guard(
    CARD,
    ['TabsList', 'TabsTrigger'],
    (element) =>
      `Don't set spacing/surface/radius utilities (gap-*, p-*/px-*/py-*, rounded-*, bg-*, border, shadow-*, text-xs|sm|base|lg) on <${element}> — use the TabsList \`variant\` ('underline'|'toggle', with tone/size). ${LAYOUT_ONLY} See the UI/Tabs story; add a variant to components/ui/tabs.tsx if none fits. ${ESCAPE_HATCH}`,
  ),
  ...guard(
    BADGE,
    ['Badge', 'Chip'],
    (element) =>
      `Don't set geometry/colour utilities (h-*, px-*/py-*, text-xs|sm|base|lg, text-[…], rounded-*, bg-*, border) on <${element}> — use the \`variant\`, \`size\` ('sm'|'default'|'lg'|'auto'), and \`shape\` ('pill'|'tag') props. ${LAYOUT_ONLY} See the UI/${element} story; add a variant to components/ui/${element.toLowerCase()}.tsx if none fits. ${ESCAPE_HATCH}`,
  ),
  ...guard(
    DIALOG,
    [
      'DialogContent',
      'DialogHeader',
      'DialogFooter',
      'SheetContent',
      'SheetHeader',
      'SheetFooter',
      'DrawerContent',
      'DrawerHeader',
      'DrawerFooter',
    ],
    (element) =>
      `Don't set width/padding/surface utilities (max-w-*, w-[…], p-*/px-*/py-*, gap-*, rounded-*, bg-*, border, shadow-*) on <${element}> — use the \`size\`, \`padding\`, \`surface\`, and (Header/Footer) \`divided\` props. Layout-only className (max-h-*, w-full, flex/grid, overflow) is fine. See the UI/Dialog|Sheet|Drawer story; add a variant to the primitive if none fits. ${ESCAPE_HATCH}`,
  ),
])

export const designSystemClassName = createRule({
  name: 'designSystemClassName',
  query: ast('JSX_OPENING_ELEMENT', 'JSX_SELF_CLOSING_ELEMENT'),
  run(node, report) {
    const { utilities, message } = GUARDS.get(node.name?.text) ?? {}
    const className = utilities && getAttribute(node, 'className')
    for (const literal of className ? className.descendants(STRINGS) : []) {
      if (utilities.test(unquote(literal.text))) {
        report(literal, message)
      }
    }
  },
})
