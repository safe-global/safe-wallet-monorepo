import { ast } from '@biomejs/runtime/plugin'
import { createRule } from './shared.js'

const PUBLIC_FILE = /\/src\/features\/[^/]+\/public\/(.+)$/
const TOP_LEVEL_FILES = /^(types|constants|utils)\.ts$/
const FOLDERS = /^(components|hooks|store|services|utils|__tests__)\//

/** public/ mirrors the private layout: only the feature-root files sit at its top level. */
export const featurePublicLayout = createRule({
  name: 'featurePublicLayout',
  query: ast('JS_MODULE'),
  run(node, report, { filePath }) {
    const [, path] = filePath.match(PUBLIC_FILE) ?? []
    if (!path) {
      return
    }
    if (/(^|\/)index\.tsx?$/.test(path)) {
      report(node, 'No index files in public/: name the file after what it exports.')
    } else if (!TOP_LEVEL_FILES.test(path) && !FOLDERS.test(path)) {
      report(
        node,
        'Put public files in components/, hooks/, store/, services/ or utils/. Only types.ts, constants.ts and utils.ts sit at the top of public/.',
      )
    }
  },
})
