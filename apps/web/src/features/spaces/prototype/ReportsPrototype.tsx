import { ReportsPage } from '@safe-global/views/features/spaces/components/Reports/ReportsPage'

import { useCopyValue } from './hooks/useCopyValue'
import { useReport } from './hooks/useReport'
import { useReportExport } from './hooks/useReportExport'
import { useReportNavigation } from './hooks/useReportNavigation'
import { DEFAULT_SCENARIO, type ReportsScenario } from './reportScenario'

export type ReportsPrototypeProps = Partial<ReportsScenario> & {
  onChangeCurrency: () => void
  onChoosePlan: () => void
  onAddAccounts: () => void
}

export const ReportsPrototype = ({
  onChangeCurrency,
  onChoosePlan,
  onAddAccounts,
  ...overrides
}: ReportsPrototypeProps) => {
  const scenario = { ...DEFAULT_SCENARIO, ...overrides }
  const { snapshots, ...report } = useReport(scenario)

  return (
    <ReportsPage
      {...report}
      {...useReportNavigation(scenario)}
      {...useReportExport(scenario, snapshots)}
      {...useCopyValue()}
      onChangeCurrency={onChangeCurrency}
      onChoosePlan={onChoosePlan}
      onAddAccounts={onAddAccounts}
    />
  )
}
