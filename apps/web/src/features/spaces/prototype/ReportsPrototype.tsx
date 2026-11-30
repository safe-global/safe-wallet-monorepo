import { ReportsPage } from '@safe-global/views/features/spaces/components/Reports/ReportsPage'

import { useCopyValue } from './hooks/useCopyValue'
import { useReport } from './hooks/useReport'
import { useReportCurrency } from './hooks/useReportCurrency'
import { useReportExport } from './hooks/useReportExport'
import type { ReportScenario } from './reportScenario'

type ReportsPrototypeProps = {
  scenario?: ReportScenario
  isAdmin?: boolean
  onChoosePlan?: () => void
  onUnavailableAction?: () => void
}

const noop = (): void => undefined

export const ReportsPrototype = ({
  scenario = 'active',
  isAdmin = true,
  onChoosePlan = noop,
  onUnavailableAction = noop,
}: ReportsPrototypeProps) => {
  const { selected, ...currency } = useReportCurrency()
  const { snapshots, ...report } = useReport(scenario, isAdmin, selected)
  const copy = useCopyValue()
  const reportExport = useReportExport(scenario, snapshots)

  return (
    <ReportsPage
      {...currency}
      {...report}
      {...reportExport}
      {...copy}
      onChoosePlan={onChoosePlan}
      onUnavailableAction={onUnavailableAction}
    />
  )
}
