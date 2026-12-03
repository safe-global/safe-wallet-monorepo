import { useMemo, useState } from 'react'

import type { ReportsPageProps } from '@safe-global/views/features/spaces/components/Reports/ReportsPage'

import type { ReportsScenario } from '../reportScenario'
import {
  buildSnapshot,
  currencyAt,
  findCurrency,
  monthEndText,
  reportPoints,
  totalValue,
  type Snapshot,
} from '../reportSnapshots'
import { formatMoney, toCopyValue, toReportChart, toReportRows } from '../reportView'
import { SAMPLE_DEFAULT_CURRENCY, SAMPLE_SAFES, SAMPLE_TODAY, SAMPLE_UNREADABLE_SAFE } from '../sampleData'

const LOCK_NOTE = 'Past month ends keep the currency they were captured in.'

type Report = Pick<
  ReportsPageProps,
  | 'status'
  | 'currency'
  | 'isAdmin'
  | 'total'
  | 'totalCopyValue'
  | 'chart'
  | 'rows'
  | 'lockNote'
  | 'planNotice'
  | 'unreadNotice'
  | 'onRetryUnread'
  | 'onReload'
> & { snapshots: Snapshot[] }

const statusOf = (scenario: ReportsScenario, hasReloaded: boolean): ReportsPageProps['status'] => {
  if (scenario.plan === 'locked') return 'locked'
  if (!scenario.hasSafeAccounts) return 'empty'
  if (scenario.load === 'failed' && !hasReloaded) return 'failed'
  if (scenario.load === 'loading') return 'loading'
  return 'ready'
}

export const useReport = (scenario: ReportsScenario): Report => {
  const [hasRetried, setHasRetried] = useState(false)
  const [hasReloaded, setHasReloaded] = useState(false)
  const { isAdmin, currencyHistory, monthEndCount } = scenario
  const isUnread = scenario.hasUnreadSafeAccount && !hasRetried

  const points = useMemo(() => reportPoints(SAMPLE_TODAY, monthEndCount), [monthEndCount])
  const snapshots = useMemo(
    () =>
      points.map((point) =>
        buildSnapshot(
          point,
          SAMPLE_SAFES,
          currencyAt(point, currencyHistory),
          isUnread && point.isNow ? [SAMPLE_UNREADABLE_SAFE] : [],
        ),
      ),
    [points, currencyHistory, isUnread],
  )
  const usdSnapshots = useMemo(
    () => points.map((point) => buildSnapshot(point, SAMPLE_SAFES, SAMPLE_DEFAULT_CURRENCY)),
    [points],
  )
  const rows = useMemo(() => toReportRows(snapshots), [snapshots])
  const chart = useMemo(() => toReportChart(snapshots, usdSnapshots), [snapshots, usdSnapshots])
  const workspaceCurrency = findCurrency(currencyHistory.at(-1)?.code ?? SAMPLE_DEFAULT_CURRENCY.code)
  const now = snapshots[0]

  return {
    snapshots,
    status: statusOf(scenario, hasReloaded),
    currency: workspaceCurrency.code,
    isAdmin,
    total: formatMoney(totalValue(now), now.currency),
    totalCopyValue: toCopyValue(totalValue(now), now.currency),
    chart,
    rows,
    lockNote: rows.some((row) => row.currency !== workspaceCurrency.code) ? LOCK_NOTE : undefined,
    planNotice:
      scenario.plan === 'trialEnding'
        ? {
            title: `Your trial ends on ${monthEndText(SAMPLE_TODAY)}.`,
            description: `Reports are part of Safe Pro.${isAdmin ? '' : ' Ask an admin to choose a plan.'}`,
            actionLabel: isAdmin ? 'Choose a plan' : undefined,
          }
        : undefined,
    unreadNotice: isUnread
      ? {
          title: `1 of ${SAMPLE_SAFES.length} Safe accounts could not be read. Its balance is missing from the total.`,
          actionLabel: 'Try again',
        }
      : undefined,
    onRetryUnread: () => setHasRetried(true),
    onReload: () => setHasReloaded(true),
  }
}
