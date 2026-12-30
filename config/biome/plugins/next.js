import { ast, nodeKinds } from '@biomejs/runtime/plugin'
import { createRareRule, createRule, findImport, getAttribute, getStringAttribute, unquote } from './shared.js'

const ELEMENTS = nodeKinds('JSX_ELEMENT')
const PAGE_FILE = /\/src\/pages\/(.+)$/
const DOCUMENT_FILE = /\/pages\/_document(\.|\/index\.)/
const PAGE_FUNCTIONS = ['getStaticProps', 'getStaticPaths', 'getServerSideProps']

const isElement = (node, name) => (node.openingElement?.name ?? node.name)?.text === name
const getHeads = (root) => root.descendants(ELEMENTS).filter((node) => isElement(node, 'Head'))

export const noAssignModuleVariable = createRule({
  name: 'noAssignModuleVariable',
  query: ast('JS_VARIABLE_DECLARATOR'),
  run(node, report) {
    if (node.id?.text === 'module') {
      report(node, 'Do not assign to the variable `module`.')
    }
  },
})

export const noCssTags = createRule({
  name: 'noCssTags',
  severity: 'warning',
  query: ast('JSX_OPENING_ELEMENT', 'JSX_SELF_CLOSING_ELEMENT'),
  run(node, report) {
    const href = getStringAttribute(node, 'href')
    if (isElement(node, 'link') && getStringAttribute(node, 'rel') === 'stylesheet' && href && !/^https?/.test(href)) {
      report(node, 'Do not include stylesheets manually.')
    }
  },
})

export const noDuplicateHead = createRule({
  name: 'noDuplicateHead',
  query: ast('JS_MODULE'),
  run(root, report) {
    if (!findImport(root, 'next/document')) {
      return
    }
    for (const head of getHeads(root).slice(1)) {
      report(head, 'Do not include multiple instances of `<Head/>`.')
    }
  },
})

export const noScriptComponentInHead = createRule({
  name: 'noScriptComponentInHead',
  query: ast('JS_MODULE'),
  run(root, report) {
    if (!findImport(root, 'next/head')) {
      return
    }
    for (const head of getHeads(root).filter(({ elements }) => elements.some((child) => isElement(child, 'Script')))) {
      report(head, '`next/script` should not be used in the `next/head` component. Move `<Script />` outside of it.')
    }
  },
})

export const noTitleInDocumentHead = createRule({
  name: 'noTitleInDocumentHead',
  severity: 'warning',
  query: ast('JS_MODULE'),
  run(root, report) {
    if (!findImport(root, 'next/document')) {
      return
    }
    for (const title of getHeads(root).flatMap(({ elements }) =>
      elements.filter((child) => isElement(child, 'title')),
    )) {
      report(title, 'Do not use `<title>` in the `<Head />` of `next/document`. Set the title in each page.')
    }
  },
})

export const noStyledJsxInDocument = createRule({
  name: 'noStyledJsxInDocument',
  severity: 'warning',
  query: ast('JSX_OPENING_ELEMENT', 'JSX_SELF_CLOSING_ELEMENT'),
  run(node, report, { filePath }) {
    if (DOCUMENT_FILE.test(filePath) && isElement(node, 'style') && getAttribute(node, 'jsx')) {
      report(node, '`styled-jsx` should not be used in `pages/_document`.')
    }
  },
})

/**
 * Next's rule lists the pages directory. A plugin cannot, so every same-origin path counts, except
 * files and API routes. Tests are left out, because they link to made-up paths.
 */
export const noHtmlLinkForPages = createRule({
  name: 'noHtmlLinkForPages',
  severity: 'warning',
  query: ast('JSX_OPENING_ELEMENT', 'JSX_SELF_CLOSING_ELEMENT'),
  run(node, report, { filePath }) {
    const href = isElement(node, 'a') && !filePath.includes('.test.') ? getStringAttribute(node, 'href') : undefined
    const isPage = /^\/(?!\/|api\/)[^.]*$/.test(href?.replace(/[?#].*$/, '') ?? '')
    if (isPage && getStringAttribute(node, 'target') !== '_blank' && !getAttribute(node, 'download')) {
      report(node, `Do not use an \`<a>\` element to navigate to \`${href}\`. Use a link component instead.`)
    }
  },
})

const LOCATION = /^(?:(?:window|globalThis|document|self)\.)?location\.(assign|href)$/

const getStaticPrefix = (node) => {
  if (node?.kind === 'JS_STRING_LITERAL_EXPRESSION') {
    return unquote(node.text)
  }
  if (node?.kind === 'JS_TEMPLATE_EXPRESSION') {
    return node.text.slice(1, -1).replace(/\$\{[\s\S]*$/, '')
  }
  return node?.kind === 'JS_BINARY_EXPRESSION' && node.operatorToken === '+' ? getStaticPrefix(node.left) : undefined
}

export const noLocationAssignRelativeDestination = createRareRule({
  name: 'noLocationAssignRelativeDestination',
  severity: 'warning',
  kinds: ['JS_CALL_EXPRESSION', 'JS_ASSIGNMENT_EXPRESSION'],
  mentions: /\blocation\b/,
  run(node, report) {
    const isCall = node.kind === 'JS_CALL_EXPRESSION'
    const target = (isCall ? node.callee : node.left)?.text ?? ''
    if (target.match(LOCATION)?.[1] !== (isCall ? 'assign' : 'href')) {
      return
    }
    const destination = getStaticPrefix(isCall ? node.arguments?.args[0] : node.right)
    if (destination !== undefined && !/^(?:[a-z][\d+.a-z-]*:|\/\/)/i.test(destination)) {
      report(node, `Do not use \`${target}\` to navigate to a relative URL. Use the router instead.`)
    }
  },
})

const getEditDistance = (source, target) => {
  let previous = Array.from({ length: target.length + 1 }, (_, index) => index)
  for (let row = 1; row <= source.length; row++) {
    const current = [row]
    for (let column = 1; column <= target.length; column++) {
      const substitution = previous[column - 1] + (source[row - 1] === target[column - 1] ? 0 : 1)
      current[column] = Math.min(previous[column] + 1, current[column - 1] + 1, substitution)
    }
    previous = current
  }
  return previous[target.length]
}

export const noNextTypos = createRule({
  name: 'noNextTypos',
  severity: 'warning',
  query: ast('JS_EXPORT'),
  run(node, report, { filePath }) {
    const clause = node.exportClause
    const declaration = clause?.declaration ?? clause
    const names = (declaration?.declarators ?? [declaration]).map((item) => item?.id?.text).filter(Boolean)
    for (const name of PAGE_FILE.test(filePath) ? names : []) {
      const intended = PAGE_FUNCTIONS.find((candidate) => getEditDistance(candidate, name) === 1)
      if (intended) {
        report(node, `${name} may be a typo. Did you mean ${intended}?`)
      }
    }
  },
})

export const noAnonymousDefaultExport = createRule({
  name: 'noAnonymousDefaultExport',
  severity: 'warning',
  query: ast(
    'JS_EXPORT_DEFAULT_EXPRESSION_CLAUSE',
    'JS_FUNCTION_EXPORT_DEFAULT_DECLARATION',
    'JS_CLASS_EXPORT_DEFAULT_DECLARATION',
  ),
  run(node, report) {
    const isAnonymous =
      node.kind === 'JS_EXPORT_DEFAULT_EXPRESSION_CLAUSE'
        ? /^JS_(ARRAY|ARROW_FUNCTION|OBJECT|NEW|TEMPLATE|\w+_LITERAL)_EXPRESSION$/.test(node.expression?.kind)
        : !node.id
    if (isAnonymous) {
      report(node, 'Assign the value to a variable before exporting it as the default export.')
    }
  },
})
