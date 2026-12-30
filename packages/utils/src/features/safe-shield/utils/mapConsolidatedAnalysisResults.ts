import groupBy from 'lodash/groupBy'
import type {
  AnalysisResult,
  AnyStatus,
  GroupedAnalysisResults,
  FallbackHandlerDetails,
  ContractDetails,
} from '../types'
import { CommonSharedStatus, ContractStatus, RecipientStatus, Severity, StatusGroup } from '../types'
import { MULTI_RESULT_DESCRIPTION } from '../constants'
import { getPrimaryResult, sortBySeverity } from './analysisUtils'
import type { RecipientAnalysisResults, ContractAnalysisResults, ThreatAnalysisResults } from '../types'

interface ConsolidatedAnalysisResult<T extends AnyStatus = AnyStatus> extends Omit<AnalysisResult<T>, 'addresses'> {
  addresses: string[]
}

type ConsolidatedResults<T extends AnyStatus = AnyStatus> = {
  [group in StatusGroup]?: { [type in T]?: ConsolidatedAnalysisResult<T>[] }
}

/** A failed activity lookup wins a severity tie over low activity, so it is never hidden by address order. */
const getPrimaryGroupResult = (group: StatusGroup, results: AnalysisResult[]): AnalysisResult | null => {
  if (group !== StatusGroup.RECIPIENT_ACTIVITY) {
    return getPrimaryResult(results)
  }

  const failedFirst = [...results].sort(
    (a, b) => Number(b.type === CommonSharedStatus.FAILED) - Number(a.type === CommonSharedStatus.FAILED),
  )
  return getPrimaryResult(failedFirst)
}

/** The allowlist can refuse recipients for different reasons, so everything but its passes stays visible. */
const getVisibleGroupResults = (group: StatusGroup, results: AnalysisResult[]): AnalysisResult[] => {
  const primary = getPrimaryGroupResult(group, results)
  if (!primary) {
    return []
  }
  return group === StatusGroup.RECIPIENT_ALLOWLIST
    ? results.filter(({ severity }) => primary.severity === Severity.OK || severity !== Severity.OK)
    : [primary]
}

const TYPES_SPLIT_BY_DESCRIPTION: readonly string[] = [
  RecipientStatus.BLOCKED_BY_ALLOWLIST,
  RecipientStatus.NOT_ON_ALLOWLIST,
]

/** The description of a blocked recipient names the reason or the token, so each needs a result of its own. */
const splitByDescription = ([type, results]: [string, ConsolidatedAnalysisResult[]]): [
  string,
  ConsolidatedAnalysisResult[],
][] =>
  TYPES_SPLIT_BY_DESCRIPTION.includes(type)
    ? Object.values(groupBy(results, 'description')).map((sameDescription) => [type, sameDescription])
    : [[type, results]]

/**
 * Consolidates multiple address analysis results by grouping them by status type
 * Generates appropriate multi-recipient descriptions for each group
 */
export const mapConsolidatedAnalysisResults = (
  addressesResultsMap: RecipientAnalysisResults | ContractAnalysisResults | ThreatAnalysisResults,
  addressResults: GroupedAnalysisResults[],
): AnalysisResult[] => {
  const results: AnalysisResult[] = []
  const addresses = Object.keys(addressesResultsMap)

  /**
   * Consolidates the address results by grouping them by status type
   * and returns a map of consolidated results by group
   */
  const consolidatedResults = addressResults.reduce<ConsolidatedResults>(
    (acc, currentAddressResults, currentAddressResultIndex) => {
      for (const [group, groupResults] of Object.entries(currentAddressResults) as [StatusGroup, AnalysisResult[]][]) {
        if (!Array.isArray(groupResults)) {
          continue
        }
        const primaryGroupResult = getPrimaryResult(groupResults || [])

        if (primaryGroupResult) {
          acc[group] = {
            ...(acc[group] || {}),
            [primaryGroupResult.type]: [
              ...(acc[group]?.[primaryGroupResult.type] || []),
              { ...primaryGroupResult, addresses: [addresses[currentAddressResultIndex]] },
            ],
          }
        }
      }
      return acc
    },
    {},
  )

  for (const [group, groupResults] of Object.entries(consolidatedResults)) {
    const currentGroupResults = [] as AnalysisResult[]

    for (const [type, typeResults] of Object.entries(groupResults).flatMap(splitByDescription)) {
      const numResults = typeResults.length
      if (numResults > 0) {
        const formatPluralDescription =
          MULTI_RESULT_DESCRIPTION[type as keyof typeof MULTI_RESULT_DESCRIPTION] || (() => typeResults[0].description)

        let addresses: (ContractDetails & { address: string })[]

        // For UNOFFICIAL_FALLBACK_HANDLER, use fallback handler addresses instead of contract addresses
        if (type === ContractStatus.UNOFFICIAL_FALLBACK_HANDLER) {
          addresses = typeResults
            .map((result) =>
              'fallbackHandler' in result ? (result.fallbackHandler as FallbackHandlerDetails | undefined) : undefined,
            )
            .filter((fh) => fh !== undefined)
            .map((fh) => ({
              address: fh.address,
              name: fh.name,
              logoUrl: fh.logoUrl,
            }))
        } else {
          addresses = typeResults
            .flatMap((result) => result.addresses)
            .filter((addresses) => addresses !== undefined)
            .map((addresses) => {
              const result = (addressesResultsMap as Record<string, { name?: string; logoUrl?: string }>)[addresses]
              return {
                address: addresses,
                name: result?.name,
                logoUrl: result?.logoUrl,
              }
            })
        }

        currentGroupResults.push({
          severity: typeResults[0].severity,
          title: typeResults[0].title,
          type: type as AnyStatus,
          description: formatPluralDescription(numResults, addressResults.length, typeResults[0].tokens),
          // A refusal of the whole transaction must not point at recipients
          addresses: type === RecipientStatus.TRANSACTION_BLOCKED_BY_ALLOWLIST ? undefined : addresses,
        })
      }
    }

    results.push(...getVisibleGroupResults(group as StatusGroup, currentGroupResults))
  }

  return sortBySeverity(results.filter(Boolean))
}
