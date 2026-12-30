import { ast, nodeKinds } from '@biomejs/runtime/plugin'
import { createRule, FUNCTION_KINDS, FUNCTIONS, stripTypeCast } from './shared.js'

const RETURNS = nodeKinds('JS_RETURN_STATEMENT')
const DEPRECATED =
  /^(?:React|ReactDOM|ReactDOMClient)\.(?:addons|createClass|PropTypes|DOM|initializeTouchEvents|unmountComponentAtNode|renderToString|renderComponent|renderToStaticMarkup|createFactory|render|hydrate|findDOMNode|unstable_\w+)$/
const DEPRECATED_LIFECYCLE = /^componentWill(?:Mount|ReceiveProps|Update)$/

const returnsJsx = (node) => {
  const body = stripTypeCast(node.body)
  if (!body || body.kind !== 'JS_FUNCTION_BODY') {
    return body?.kind === 'JSX_TAG_EXPRESSION'
  }
  return body
    .descendants(RETURNS)
    .some(
      (statement) =>
        statement.ancestors().find((ancestor) => FUNCTIONS.has(ancestor))?.text === node.text &&
        stripTypeCast(statement.argument)?.kind === 'JSX_TAG_EXPRESSION',
    )
}

const getEnclosing = (node) =>
  node.ancestors().find(({ kind }) => kind !== 'JS_PARENTHESIZED_EXPRESSION' && kind !== 'JS_CALL_ARGUMENT_LIST')

/** An anonymous component that React DevTools cannot name: wrapped in memo or forwardRef, or returned or exported. */
export const displayName = createRule({
  name: 'displayName',
  query: ast('JS_ARROW_FUNCTION_EXPRESSION', 'JS_FUNCTION_EXPRESSION', 'JS_FUNCTION_EXPORT_DEFAULT_DECLARATION'),
  run(node, report) {
    const parent = getEnclosing(node)
    const isWrapped =
      parent?.kind === 'JS_CALL_ARGUMENTS' &&
      /^(React\.)?(memo|forwardRef)$/.test(parent.parent?.callee?.text) &&
      parent.parent.parent?.kind !== 'JS_INITIALIZER_CLAUSE'
    const isUnnamed =
      isWrapped ||
      /^(JS_RETURN_STATEMENT|JS_ARROW_FUNCTION_EXPRESSION|JS_EXPORT_DEFAULT_EXPRESSION_CLAUSE|JS_EXPORT)$/.test(
        parent?.kind,
      )
    if (isUnnamed && !node.id && returnsJsx(node)) {
      report(node, 'Component definition is missing display name.')
    }
  },
})

export const noDeprecatedReact = createRule({
  name: 'noDeprecatedReact',
  query: ast('JS_STATIC_MEMBER_EXPRESSION', 'JS_METHOD_CLASS_MEMBER'),
  run(node, report) {
    const name = node.kind === 'JS_METHOD_CLASS_MEMBER' ? node.name?.text : node.text
    if (DEPRECATED.test(name) || (node.name && DEPRECATED_LIFECYCLE.test(name))) {
      report(node, `${name} is deprecated.`)
    }
  },
})

export const noRemovedReactMethods = createRule({
  name: 'noRemovedReactMethods',
  query: ast('JS_CALL_EXPRESSION'),
  run(node, report) {
    const callee = node.callee?.text ?? ''
    if (/^(?:findDOMNode|(?:React|ReactDOM)\.findDOMNode)$/.test(callee)) {
      report(node, 'Do not use findDOMNode. It was removed in React 19.')
    }
    if (callee === 'this.isMounted') {
      report(node, 'Do not use isMounted.')
    }
  },
})

export const requireRenderReturn = createRule({
  name: 'requireRenderReturn',
  query: ast(...FUNCTION_KINDS),
  run(node, report) {
    const classNode = node
      .ancestors()
      .find(({ kind }) => /^JS_CLASS_(DECLARATION|EXPRESSION|EXPORT_DEFAULT_DECLARATION)$/.test(kind))
    const isComponent = /^(React\.)?(Pure)?Component$/.test(classNode?.extendsClause?.superClass?.text)
    if (isComponent && node.kind === 'JS_METHOD_CLASS_MEMBER' && node.name?.text === 'render') {
      if (node.body && node.body.descendants(RETURNS).length === 0) {
        report(node, 'Your render method should have a return statement.')
      }
    }
  },
})

const CURLY_REQUIRED = /[{}<>"'&\\\n]|^\s|\s$/

/** Biome's useConsistentCurlyBraces also removes the braces that keep a leading or trailing space. */
export const jsxCurlyBracePresence = createRule({
  name: 'jsxCurlyBracePresence',
  query: ast('JSX_EXPRESSION_ATTRIBUTE_VALUE', 'JSX_EXPRESSION_CHILD'),
  run(node, report) {
    const { expression } = node
    const text = expression?.text.slice(1, -1) ?? ''
    const isPlainText =
      expression?.kind === 'JS_STRING_LITERAL_EXPRESSION' ||
      (expression?.kind === 'JS_TEMPLATE_EXPRESSION' && !expression.tag && !text.includes('${'))
    if (isPlainText && !CURLY_REQUIRED.test(text)) {
      report(node, 'Curly braces are unnecessary here.')
    }
  },
})

const HOOK = /^use([A-Z]\w*)?$/

const getFunctionName = (node) => {
  const owner = getEnclosing(node)
  return (node.id ?? (owner?.kind === 'JS_INITIALIZER_CLAUSE' ? owner.parent?.id : undefined))?.text
}

/** Biome's useHookAtTopLevel accepts a hook in a named function that is neither a component nor a hook. */
export const hookOwner = createRule({
  name: 'hookOwner',
  query: ast('JS_CALL_EXPRESSION'),
  run(node, report) {
    if (!HOOK.test(node.callee?.text.replace(/^React\./, ''))) {
      return
    }
    const name = getFunctionName(node.ancestors().find((ancestor) => FUNCTIONS.has(ancestor)) ?? node)
    if (name && !HOOK.test(name) && !/^_*[A-Z]/.test(name)) {
      report(node, `Hook "${node.callee.text}" is called in "${name}", which is neither a component nor a hook.`)
    }
  },
})

const EFFECT = /^use(Layout|Insertion)?Effect$/
const HOOK_WITH_DEPENDENCIES = /^use((Layout|Insertion)?Effect|Memo|Callback|Async(DeepCompare)?)$/
const REFERENCES = nodeKinds('JS_REFERENCE_IDENTIFIER')

const isModuleBinding = (model, reference) =>
  /^JS_(MODULE|SCRIPT)$/.test(model.binding(reference)?.scope().syntax().kind)

/** Biome's own check for extra dependencies also rejects one that only triggers an effect, which is a valid use. */
export const unnecessaryDependencies = createRule({
  name: 'unnecessaryDependencies',
  severity: 'warning',
  query: ast('JS_CALL_EXPRESSION', { semantic: true }),
  run(node, report, { model }) {
    const hook = node.callee?.text.replace(/^React\./, '')
    const [callback, dependencies] = node.arguments?.args ?? []
    if (
      !HOOK_WITH_DEPENDENCIES.test(hook) ||
      dependencies?.kind !== 'JS_ARRAY_EXPRESSION' ||
      !FUNCTIONS.has(callback)
    ) {
      return
    }
    const used = new Set(callback.descendants(REFERENCES).map(({ text }) => text))
    for (const dependency of dependencies.elements) {
      const [root] = dependency.descendants?.(REFERENCES) ?? []
      const isUnused = !EFFECT.test(hook) && root && !used.has(root.text)
      if (root && (isUnused || isModuleBinding(model, root) || /\.current$/.test(dependency.text))) {
        report(node, `${hook} has an unnecessary dependency: '${dependency.text}'.`)
      }
    }
  },
})
