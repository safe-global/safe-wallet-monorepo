import type { ReactElement } from 'react'
import { ChartPie } from 'lucide-react'

import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@safe-global/views/components/ui/empty'

export const ReportsUnavailable = (): ReactElement => (
  <Empty className="rounded-xl bg-card" data-testid="reports-empty">
    <EmptyHeader>
      <EmptyMedia variant="icon">
        <ChartPie />
      </EmptyMedia>
      <EmptyTitle>No Safe accounts yet</EmptyTitle>
      <EmptyDescription>Add Safe accounts to this Workspace to see what it holds.</EmptyDescription>
    </EmptyHeader>
  </Empty>
)
