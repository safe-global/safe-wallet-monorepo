import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import type { ReportDto, ReportsDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { ReportRow, UnreadSafeAccounts } from '@safe-global/views/features/spaces/components/Reports/types'
import useChains from '@/hooks/useChains'
import { useReportsGetReportV1Query } from '@/store/api/gateway/workspaceReports'
import { NOW, toReportRow, withBreakdown } from './reportRows'
import { groupByAddress, subtotalOf } from './safeGroups'

export type ReportRowsState = {
  rows: ReportRow[]
  loadingRowId?: string
  isBreakdownFailed: boolean
  unread?: UnreadSafeAccounts
  refetchNow?: () => void
}

const unreadOf = (nowReport: ReportDto | undefined): UnreadSafeAccounts => {
  const safes = groupByAddress(nowReport?.bySafe ?? [])
  const count = safes.filter((entries) => {
    const { isUnavailable, isPartial } = subtotalOf(entries)
    return isUnavailable || isPartial
  }).length
  return count === 0 ? 'unknown' : { count, total: safes.length }
}

/**
 * The rows of the reports table, with the breakdown of the opened period.
 *
 * Args:
 *   spaceId: The Workspace.
 *   reports: The summaries of Now and every month end, undefined while they load.
 *   openRowId: The period whose breakdown is open, if any.
 *
 * Returns:
 *   The rows, the period whose breakdown is loading, whether that breakdown failed, and the
 *   Safe accounts Now could not read with a way to read them again.
 */
export const useReportRows = (
  spaceId: string,
  reports: ReportsDto | undefined,
  openRowId: string | undefined,
): ReportRowsState => {
  const { configs } = useChains()
  const isNowIncomplete = reports?.now.state === 'incomplete'
  const opened = useReportsGetReportV1Query(openRowId ? { spaceId, period: openRowId } : skipToken)
  const now = useReportsGetReportV1Query(isNowIncomplete ? { spaceId, period: NOW } : skipToken)

  const rows = useMemo((): ReportRow[] => {
    if (!reports) return []
    return [reports.now, ...reports.periods].map((summary) => {
      const row = toReportRow(summary)
      return opened.currentData && row.id === opened.currentData.period
        ? withBreakdown(row, opened.currentData, configs)
        : row
    })
  }, [reports, opened.currentData, configs])

  return {
    rows,
    loadingRowId: opened.isFetching && !opened.currentData ? openRowId : undefined,
    isBreakdownFailed: opened.isError,
    unread: isNowIncomplete ? unreadOf(now.currentData) : undefined,
    refetchNow: now.isUninitialized ? undefined : now.refetch,
  }
}
