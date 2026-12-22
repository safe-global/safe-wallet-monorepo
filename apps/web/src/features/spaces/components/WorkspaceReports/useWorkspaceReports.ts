import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/router'
import type { ReportsDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { ReportsPageProps } from '@safe-global/views/features/spaces/components/Reports/ReportsPage/ReportsPage'
import type { BreakdownView } from '@safe-global/views/features/spaces/components/Reports/types'
import { AppRoutes } from '@/config/routes'
import useCopyToClipboard from '@/hooks/useCopyToClipboard'
import { useReportsGetReportsV1Query } from '@/store/api/gateway/workspaceReports'
import { useIsAdmin } from '../../public/hooks/useSpaceMembers'
import { moneyOrDash } from './reportRows'
import { EMPTY_CHART, toChart } from './reportChart'
import { isNoSubscriptionError, toReportsError } from './reportErrors'
import { useReportRows } from './useReportRows'
import { useReportExport } from './csv/useReportExport'

// A report that loaded stays on screen when a refetch fails; only a lapsed subscription replaces it.
// A Workspace without Safes still shows its past month ends; it is empty only with none.
const statusOf = (reports: ReportsDto | undefined, error: unknown): ReportsPageProps['status'] => {
  if (isNoSubscriptionError(error)) {
    return 'locked'
  }
  if (reports) {
    return reports.now.safeCount === 0 && reports.periods.length === 0 ? 'empty' : 'ready'
  }
  return error ? toReportsError(error) : 'loading'
}

const toggle = (ids: string[], id: string): string[] =>
  ids.includes(id) ? ids.filter((openId) => openId !== id) : [...ids, id]

const useOpenRow = () => {
  const [openRowId, setOpenRowId] = useState<string>()
  const [breakdownView, setBreakdownView] = useState<BreakdownView>('safeAccount')
  const [openSafeLineIds, setOpenSafeLineIds] = useState<string[]>([])

  return {
    openRowId,
    breakdownView,
    openSafeLineIds,
    onToggleRow: (id: string) => setOpenRowId((current) => (current === id ? undefined : id)),
    onSelectPoint: setOpenRowId,
    onBreakdownViewChange: setBreakdownView,
    onToggleSafeLine: (id: string) => setOpenSafeLineIds((ids) => toggle(ids, id)),
  }
}

const useSpaceNavigation = (spaceId: string) => {
  const router = useRouter()
  const goTo = useCallback((pathname: string) => () => router.push({ pathname, query: { spaceId } }), [router, spaceId])
  return {
    onChangeCurrency: goTo(AppRoutes.spaces.settingsGeneral),
    onChoosePlan: goTo(AppRoutes.spaces.plans),
    onAddAccounts: goTo(AppRoutes.spaces.safeAccounts),
  }
}

/** The header and summary fields of Now, empty until the reports load. */
const nowSummaryOf = (reports: ReportsDto | undefined) => {
  if (!reports) {
    return { currency: '', total: '', totalCopyValue: '', hasLockedMonthEnds: false }
  }
  const { now } = reports
  return {
    currency: now.fiatCode,
    total: moneyOrDash(now.total, now.fiatCode),
    totalCopyValue: now.total ?? '',
    hasLockedMonthEnds: reports.periods.some((period) => period.fiatCode !== now.fiatCode),
  }
}

/** The props of the Workspace reports page. */
export const useWorkspaceReports = (spaceId: string): ReportsPageProps => {
  const { currentData: reports, error, refetch } = useReportsGetReportsV1Query({ spaceId })
  const openRow = useOpenRow()
  const { rows, loadingRowId, isBreakdownFailed, unread, refetchNow } = useReportRows(
    spaceId,
    reports,
    openRow.openRowId,
  )
  const isAdmin = useIsAdmin(spaceId)
  const { copy } = useCopyToClipboard()
  const navigation = useSpaceNavigation(spaceId)
  const reportExport = useReportExport(spaceId)

  const chart = useMemo(() => (reports ? toChart(reports.now, reports.periods) : EMPTY_CHART), [reports])

  return {
    status: statusOf(reports, error),
    ...nowSummaryOf(reports),
    canChangeCurrency: isAdmin,
    canChoosePlan: isAdmin,
    canAddAccounts: isAdmin,
    chart,
    rows,
    unread,
    refreshError: reports && error ? toReportsError(error) : undefined,
    isBreakdownFailed,
    loadingRowId,
    ...openRow,
    ...navigation,
    onCopy: copy,
    onRetryUnread: () => {
      refetch()
      refetchNow?.()
    },
    onReload: refetch,
    ...reportExport,
  }
}
