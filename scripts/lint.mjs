#!/usr/bin/env node

/**
 * Runs Biome in the current workspace and fails only on violations that biome-suppressions.json does not record.
 *
 * Usage (from a workspace, as its `lint` script):
 *   lint [files...]                 Lint the given files, or the whole workspace
 *   lint --fix [files...]           Apply Biome's safe fixes first
 *   lint --rules=<set>              `syntax` (default), `types` for the rules that need type information, or `all`
 *   lint --prune-suppressions       Remove recorded violations that no longer occur
 *   lint --suppress-rule <rule>     Record the existing violations of one rule
 */

import { execFile, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { parseArgs, promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const SUPPRESSIONS_FILE = 'biome-suppressions.json'
const MAX_REPORT_BYTES = 512 * 1024 * 1024
const TYPESCRIPT_FILE = /\.[cm]?tsx?$/
const HEADER_COMMENTS = /^(?:\s*(?:\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/))+/
const HEADER_RULES = [
  { rule: 'lint/plugin/banTsComment', pattern: /@ts-(?:ignore|nocheck)\b|@ts-expect-error(?![ \t:-]*[^\s:-][^\n]{9})/ },
  { rule: 'lint/plugin/noJsdocTypes', pattern: /@(?:param|arg|argument|returns?|prop|property)\s+\{/ },
]
const IGNORE_COMMENTS = /\/[/*][/*\s]*biome-ignore(?:-all|-start)?\s+((?:\([^)\n]*\)|[^:(\n])+)/g
const PROTECTED_RULES = [
  'lint/suspicious/noExplicitAny',
  'lint/plugin/complexity',
  'lint/plugin/maxLinesPerFunction',
  'lint/complexity/useMaxParams',
  'lint/plugin/maxParamsInTypes',
  'lint/nursery/noExcessiveNestedBlocks',
]
const TYPE_AWARE_RULE = 'lint/nursery/useAwaitThenable'
const ACT_CALL = /^await\s+act\(/
const OPTIONAL_CALL = /^await\s+(?=[\w$.]*\?\.)[\w$.?]+\(/
const PLUGIN_RULE = /\((lint\/plugin\/\w+)\)$/

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    fix: { type: 'boolean', default: false },
    rules: { type: 'string', default: 'syntax' },
    'prune-suppressions': { type: 'boolean', default: false },
    'suppress-rule': { type: 'string', multiple: true, default: [] },
  },
})

const RULE_SETS = ['syntax', 'types', 'all']
if (!RULE_SETS.includes(options.rules)) {
  throw new Error(`--rules must be one of ${RULE_SETS.join(', ')}, not '${options.rules}'`)
}
const runsSyntaxRules = options.rules !== 'types'
const runsTypeRules = options.rules !== 'syntax'

const targets = positionals.length > 0 ? positionals : ['.']
const isWholeWorkspace = targets.includes('.')

async function runBiome(args) {
  const packageJson = createRequire(import.meta.url).resolve('@biomejs/biome/package.json')
  const binary = path.join(path.dirname(packageJson), 'bin/biome')
  const command = [binary, 'lint', ...args, '--no-errors-on-unmatched', ...targets]
  // Biome exits with 1 when it finds a violation, and the report says more than the exit code.
  return execFileAsync(process.execPath, command, { maxBuffer: MAX_REPORT_BYTES }).catch((error) => error)
}

const runReport = async (...args) => parseReport(await runBiome(['--reporter=json', '--max-diagnostics=none', ...args]))

/** Biome misreads `act()` and optional calls, so every `await` of one is accepted, also one that returns a plain value. */
function isFalseAwaitReport({ location }) {
  const { line, column } = location.start
  const lines = readFileSync(location.path, 'utf-8').split('\n')
  const awaited = lines[line - 1].slice(column - 1)
  return ACT_CALL.test(awaited) || OPTIONAL_CALL.test(awaited)
}

async function findTypeAwareViolations() {
  const config = path.join(import.meta.dirname, '../config/biome/type-aware.jsonc')
  const report = await runReport(`--config-path=${config}`)
  return report.filter(({ category }) => category === TYPE_AWARE_RULE).filter((item) => !isFalseAwaitReport(item))
}

/** Plugins cannot see a comment before the first token of a file, so this checks the directives there. */
function findHeaderViolations(source) {
  const header = source.match(HEADER_COMMENTS)?.[0] ?? ''
  const message = 'This directive is not allowed at the top of a file: change the code instead.'
  return HEADER_RULES.filter(({ pattern }) => pattern.test(header)).map(({ rule }) => ({ line: 1, rule, message }))
}

const isProtected = (category) => PROTECTED_RULES.some((rule) => `${rule}/`.startsWith(`${category}/`))

/** A plugin cannot check these comments, because the comment would also hide the plugin's own report. */
function findRestrictedIgnores(source) {
  return [...source.matchAll(IGNORE_COMMENTS)].flatMap(({ index, 1: categories }) =>
    categories
      .replace(/\([^)]*\)/g, ' ')
      .split(/[\s,]+/)
      .filter(isProtected)
      .map((category) => ({
        line: source.slice(0, index).split('\n').length,
        rule: 'noRestrictedIgnore',
        message: `Do not ignore '${category}': change the code instead.`,
      })),
  )
}

function listFiles() {
  const args = ['ls-files', '--cached', '--others', '--exclude-standard', ...targets]
  const { status, stdout, stderr, error } = spawnSync('git', args, { encoding: 'utf-8', maxBuffer: MAX_REPORT_BYTES })
  if (status !== 0) {
    throw new Error(`git could not list the files: ${error?.message ?? stderr}`)
  }
  return stdout.split('\n')
}

function findCommentViolations() {
  return listFiles()
    .filter((file) => TYPESCRIPT_FILE.test(file) && existsSync(file))
    .flatMap((file) => {
      const source = readFileSync(file, 'utf-8')
      const violations = [...findHeaderViolations(source), ...findRestrictedIgnores(source)]
      return violations.map((violation) => ({ file, column: 1, isError: true, ...violation }))
    })
}

/** Biome prints notices around the report, which is the one line that holds the JSON object. */
function parseReport({ stdout, stderr }) {
  const report = stdout.split('\n').find((line) => line.startsWith('{"summary"'))
  if (!report) {
    throw new Error(`Biome did not produce a report:\n${stdout}${stderr}`)
  }
  return JSON.parse(report).diagnostics
}

function toViolation({ category, severity, message, location }) {
  return {
    file: location?.path ?? '',
    line: location?.start?.line ?? 1,
    column: location?.start?.column ?? 1,
    rule: message.match(PLUGIN_RULE)?.[1] ?? category,
    isError: severity === 'error' || severity === 'fatal',
    message,
  }
}

function countByFileAndRule(violations) {
  const counts = {}
  for (const { file, rule } of violations) {
    counts[file] ??= {}
    counts[file][rule] = (counts[file][rule] ?? 0) + 1
  }
  return counts
}

function readSuppressions() {
  return existsSync(SUPPRESSIONS_FILE) ? JSON.parse(readFileSync(SUPPRESSIONS_FILE, 'utf-8')) : {}
}

function writeSuppressions(suppressions) {
  const byName = ([a], [b]) => (a < b ? -1 : 1)
  const sorted = Object.entries(suppressions)
    .map(([file, rules]) => [file, Object.fromEntries(Object.entries(rules).sort(byName))])
    .filter(([, rules]) => Object.keys(rules).length > 0)
    .sort(byName)
  writeFileSync(SUPPRESSIONS_FILE, `${JSON.stringify(Object.fromEntries(sorted), null, 2)}\n`)
}

/** The recorded violations that the run did not find again, only for files that it linted. */
function findStale(suppressions, counts) {
  const linted = targets.map((target) => path.join(target, '.'))
  const isLinted = (file) => isWholeWorkspace || linted.some((target) => `${file}/`.startsWith(`${target}/`))
  return Object.entries(suppressions)
    .filter(([file]) => isLinted(file))
    .flatMap(([file, rules]) => Object.entries(rules).map(([rule, recorded]) => ({ file, rule, recorded })))
    .filter(({ rule }) => (rule === TYPE_AWARE_RULE ? runsTypeRules : runsSyntaxRules))
    .map((entry) => ({ ...entry, found: counts[entry.file]?.[entry.rule] ?? 0 }))
    .filter(({ recorded, found }) => found < recorded)
}

function prune(suppressions, stale) {
  for (const { file, rule, found } of stale) {
    if (found === 0) {
      delete suppressions[file][rule]
    } else {
      suppressions[file][rule] = found
    }
  }
}

function suppressRules(suppressions, counts, rules) {
  for (const [file, found] of Object.entries(counts)) {
    for (const rule of rules.filter((name) => found[name])) {
      suppressions[file] = { ...suppressions[file], [rule]: found[rule] }
    }
  }
}

function printViolation({ file, line, column, rule, isError, message }) {
  const level = isError ? 'error' : 'warning'
  const text = message.replace(PLUGIN_RULE, '').replace(/\s+/g, ' ').trim()
  console.log(`${file}:${line}:${column} ${level} ${text} [${rule}]`)
  if (process.env.GITHUB_ACTIONS === 'true' && isError) {
    const annotated = path.relative(process.env.GITHUB_WORKSPACE ?? '', path.resolve(file))
    console.log(`::error file=${annotated},line=${line},col=${column},title=${rule}::${text.replaceAll('%', '%25')}`)
  }
}

async function main() {
  if (options.fix) {
    // The run below reports what is left, so the output of the fixing run adds nothing.
    await runBiome(['--write'])
  }

  const [report, typeAwareReport] = await Promise.all([
    runsSyntaxRules ? runReport() : [],
    runsTypeRules ? findTypeAwareViolations() : [],
  ])
  const violations = [
    ...[...report, ...typeAwareReport].map(toViolation),
    ...(runsSyntaxRules ? findCommentViolations() : []),
  ]
  const counts = countByFileAndRule(violations.filter(({ isError }) => isError))
  const suppressions = readSuppressions()

  if (options['suppress-rule'].length > 0) {
    suppressRules(suppressions, counts, options['suppress-rule'])
    writeSuppressions(suppressions)
  }

  let stale = findStale(suppressions, counts)
  if (options['prune-suppressions'] && stale.length > 0) {
    prune(suppressions, stale)
    writeSuppressions(suppressions)
    stale = []
  }

  const isRecorded = ({ file, rule, isError }) => isError && counts[file][rule] <= (suppressions[file]?.[rule] ?? 0)
  const reported = violations.filter((violation) => !isRecorded(violation))
  const errors = reported.filter(({ isError }) => isError)

  reported.forEach(printViolation)
  for (const { file, rule, recorded, found } of stale) {
    console.log(`${file} error ${SUPPRESSIONS_FILE} records ${recorded} of ${rule}, but ${found} are left`)
  }
  if (stale.length > 0) {
    console.log('Run the lint script with --prune-suppressions and commit the file.')
  }
  console.log(`${errors.length} errors, ${reported.length - errors.length} warnings`)
  process.exitCode = errors.length > 0 || stale.length > 0 ? 1 : 0
}

await main()
