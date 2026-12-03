import { useState } from 'react'

import type { ReportsPageProps } from '@safe-global/views/features/spaces/components/Reports/ReportsPage'

import type { ReportsScenario } from '../reportScenario'

type ReportNavigation = Pick<
  ReportsPageProps,
  | 'openRowId'
  | 'loadingRowId'
  | 'breakdownView'
  | 'openSafeLineIds'
  | 'onToggleRow'
  | 'onSelectPoint'
  | 'onBreakdownViewChange'
  | 'onToggleSafeLine'
>

/** Which row is open, which view its breakdown shows, and which Safe accounts show their networks. */
export const useReportNavigation = (
  scenario: Pick<ReportsScenario, 'openRowId' | 'loadingRowId' | 'breakdownView' | 'openSafeLineIds'>,
): ReportNavigation => {
  const [openRowId, setOpenRowId] = useState(scenario.openRowId ?? scenario.loadingRowId)
  const [breakdownView, setBreakdownView] = useState(scenario.breakdownView)
  // Keyed by row and Safe account, so an open network list survives switching views and rows.
  const [openSafeLineIds, setOpenSafeLineIds] = useState(scenario.openSafeLineIds)

  return {
    openRowId,
    loadingRowId: scenario.loadingRowId,
    breakdownView,
    openSafeLineIds,
    onToggleRow: (id) => setOpenRowId((current) => (current === id ? undefined : id)),
    onSelectPoint: setOpenRowId,
    onBreakdownViewChange: setBreakdownView,
    onToggleSafeLine: (id) =>
      setOpenSafeLineIds((current) =>
        current.includes(id) ? current.filter((open) => open !== id) : [...current, id],
      ),
  }
}
