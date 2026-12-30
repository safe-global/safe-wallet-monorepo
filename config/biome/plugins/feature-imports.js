import { ast } from '@biomejs/runtime/plugin'
import { createRule, getImportPath } from './shared.js'

const MESSAGE = 'Import feature code only from @/features/<feature>/public/. Inside the feature, use relative imports.'

const PRIVATE_IMPORTS = [/^@\/features\/[^/]+(\/(?!public\/).*)?$/, /^(\.\.?\/)+(.*\/)?features\/[^/]+\/(?!public\/)/]

const FEATURE_FILE = /\/src\/features\/(.+)$/

/** From one feature into another, a relative path names that feature's folder, not `features/`. */
const isPrivateCrossFeatureImport = (filePath, importPath) => {
  const [, featurePath] = filePath.match(FEATURE_FILE) ?? []
  if (!featurePath || !importPath.startsWith('../')) {
    return false
  }
  const folders = featurePath.split('/').slice(0, -1)
  const segments = importPath.split('/')
  const target = segments.filter((segment) => segment !== '..')
  const levelsUp = segments.length - target.length
  return levelsUp === folders.length && target.length > 1 && target[0] !== folders[0] && target[1] !== 'public'
}

export const featurePublicImports = createRule({
  name: 'featurePublicImports',
  query: ast('JS_MODULE_SOURCE', 'JS_IMPORT_CALL_EXPRESSION'),
  run(node, report, { filePath }) {
    const importPath = getImportPath(node)
    if (!importPath) {
      return
    }
    const isPrivate = PRIVATE_IMPORTS.some((pattern) => pattern.test(importPath))
    if (isPrivate || isPrivateCrossFeatureImport(filePath, importPath)) {
      report(node, MESSAGE)
    }
  },
})
