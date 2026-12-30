// Merges the JSON reports (with coverage) of sharded Vitest runs into one report.
// Usage: node merge-test-reports.mjs <dir with one subfolder per shard> <output file> [--check-thresholds]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const require = createRequire(join(process.cwd(), 'package.json'))
const { createCoverageMap } = require('istanbul-lib-coverage')

const [dir, output] = process.argv.slice(2)
const reports = existsSync(dir)
  ? readdirSync(dir)
      .map((shard) => join(dir, shard, 'report.json'))
      .filter(existsSync)
      .map((file) => JSON.parse(readFileSync(file, 'utf8')))
  : []

const isGate = process.argv.includes('--check-thresholds')

if (reports.length === 0) {
  console.log(`No reports found in ${dir}`)
  process.exit(isGate ? 1 : 0)
}

const coverage = createCoverageMap({})
const merged = { ...reports[0], success: true, testResults: [] }
const counters = Object.keys(merged).filter((key) => key.startsWith('num'))
counters.forEach((key) => (merged[key] = 0))

for (const report of reports) {
  counters.forEach((key) => (merged[key] += report[key]))
  merged.success &&= report.success
  merged.startTime = Math.min(merged.startTime, report.startTime)
  merged.testResults.push(...report.testResults)
  coverage.merge(report.coverageMap ?? {})
}

merged.coverageMap = coverage.toJSON()
writeFileSync(output, JSON.stringify(merged))

if (isGate && coverage.files().length === 0) {
  console.error('The reports hold no coverage')
  process.exit(1)
}

if (isGate) {
  const { COVERAGE_THRESHOLDS } = await import(pathToFileURL(join(process.cwd(), 'vitest.config.mts')))
  const summary = coverage.getCoverageSummary()
  const failures = Object.entries(COVERAGE_THRESHOLDS).filter(([metric, min]) => summary[metric].pct < min)
  failures.forEach(([metric, min]) =>
    console.error(`Coverage for ${metric} (${summary[metric].pct}%) is below ${min}%`),
  )
  process.exit(failures.length > 0 ? 1 : 0)
}
