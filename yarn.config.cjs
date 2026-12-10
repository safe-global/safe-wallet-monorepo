/** @type {import('@yarnpkg/types')} */
const { defineConfig } = require('@yarnpkg/types')
const fs = require('fs')
const path = require('path')

const DEPS_TO_CHECK = [
  'typescript',
  'react',
  'redux',
  'react-redux',
  '@reduxjs/toolkit',
  'eslint',
  'prettier',
  'jest',
  'jest-fixed-jsdom',
  'msw',
  'date-fns',
  '@ledgerhq/context-module',
  '@ledgerhq/device-management-kit',
  '@ledgerhq/device-signer-kit-ethereum',
  '@types/jest',
  '@types/react',
  '@types/react-dom',
  'storybook',
  '@emotion/react',
  '@emotion/styled',
  '@mui/material',
  '@mui/icons-material',
  '@safe-global/protocol-kit',
  '@safe-global/safe-apps-sdk',
  '@safe-global/safe-deployments',
  '@safe-global/safe-modules-deployments',
  '@cowprotocol/app-data',
  '@base-ui/react',
]

/**
 * Detect and report different versions of specified dependencies across workspaces
 *
 * @param {Context} context
 * @param {string[]} depsToCheck - Array of dependency names to check
 */
function detectInconsistentVersions({ Yarn }, depsToCheck = DEPS_TO_CHECK) {
  const inconsistentDeps = new Map()

  for (const depName of depsToCheck) {
    const depVersions = new Map()

    // Collect all dependencies of this type across workspaces
    for (const dependency of Yarn.dependencies({ ident: depName })) {
      if (dependency.type === `peerDependencies`) continue

      // Try different ways to get the workspace name
      let workspaceName = 'unknown'

      if (dependency.workspace) {
        workspaceName =
          dependency.workspace.manifest?.name ||
          dependency.workspace.locator?.name ||
          dependency.workspace.cwd?.split('/').pop() ||
          dependency.workspace.anchoredDescriptor?.name ||
          'root'
      } else {
        workspaceName = 'root'
      }

      const version = dependency.range

      if (!depVersions.has(version)) {
        depVersions.set(version, [])
      }
      depVersions.get(version).push({ workspaceName, dependency })
    }

    // Only report if there are inconsistencies
    if (depVersions.size > 1) {
      inconsistentDeps.set(depName, depVersions)
    } else if (depVersions.size === 1) {
      const [version, workspaces] = depVersions.entries().next().value
      console.log(`✅ ${depName} version ${version} is consistent across ${workspaces.length} workspace(s)`)
    }
  }

  // Report inconsistencies as constraint errors, so `yarn install` and `yarn constraints` fail
  if (inconsistentDeps.size > 0) {
    for (const [depName, versions] of inconsistentDeps.entries()) {
      const found = [...versions.entries()]
        .map(([version, entries]) => `${version} (${entries.map((entry) => entry.workspaceName).join(', ')})`)
        .join('; ')
      for (const entries of versions.values()) {
        for (const { dependency } of entries) {
          dependency.error(`${depName} must use one version range in every workspace; found ${found}`)
        }
      }
    }
  } else {
    console.log('\n✅ All specified dependencies have consistent versions across workspaces.\n')
  }
}

const TYPE_CHECK_SCRIPT = 'yarn run -T -B tsc --noEmit'
const TYPESCRIPT_API_RANGE = 'npm:@typescript/typescript6@^6.0.2'
const BARE_TSC = /(^|[\s;&|(])(?<!-B )tsc(\s|$)/

/**
 * Keep every `type-check` script on the native TypeScript 7 compiler (`@typescript/native`).
 *
 * `yarn run -T -B tsc` runs the root workspace's `tsc` binary. `typescript` must stay the
 * TypeScript 6 API package, whose binary is `tsc6`: a real `typescript` package also provides
 * `tsc` and wins, which silently moves every type-check off TypeScript 7.
 *
 * @param {Context} context
 */
function enforceNativeTypeCheck({ Yarn }) {
  const root = Yarn.workspace({ cwd: '.' })

  for (const dependency of Yarn.dependencies({ ident: 'typescript' })) {
    if (dependency.type === 'peerDependencies') continue
    dependency.update(TYPESCRIPT_API_RANGE)
  }

  for (const workspace of Yarn.workspaces()) {
    const scripts = workspace.manifest.scripts ?? {}
    for (const [name, script] of Object.entries(scripts)) {
      if (!BARE_TSC.test(script)) continue
      workspace.error(
        `Script "${name}" runs a bare tsc, which no workspace provides (typescript6 ships tsc6). ` +
          'Use "yarn run -T -B tsc" to run the TypeScript 7 compiler.',
      )
    }
    if (workspace === root || scripts['type-check'] === undefined) continue
    workspace.set('scripts.type-check', TYPE_CHECK_SCRIPT)
  }
}

const RESOLUTIONS_DOC = 'docs/resolutions.md'
const DOCUMENTED_RESOLUTION = /^- \*\*`([^`]+)`\*\*/gm

/**
 * Require a reason in docs/resolutions.md for every root `resolutions` entry, and no reason without an entry.
 *
 * @param {Context} context
 */
function enforceResolutionReasons({ Yarn }) {
  const root = Yarn.workspace({ cwd: '.' })
  const pinned = Object.keys(root.manifest.resolutions ?? {})
  const doc = fs.readFileSync(path.join(__dirname, RESOLUTIONS_DOC), 'utf8')
  const documented = [...doc.matchAll(DOCUMENTED_RESOLUTION)].map((match) => match[1])

  for (const key of pinned.filter((key) => !documented.includes(key))) {
    root.error(`resolutions["${key}"] has no reason. Add a line for it to ${RESOLUTIONS_DOC}.`)
  }
  for (const key of documented.filter((key) => !pinned.includes(key))) {
    root.error(`${RESOLUTIONS_DOC} explains "${key}", which is not in resolutions. Remove the line.`)
  }
}

module.exports = defineConfig({
  constraints: async (ctx) => {
    detectInconsistentVersions(ctx)
    enforceNativeTypeCheck(ctx)
    enforceResolutionReasons(ctx)
  },
})
