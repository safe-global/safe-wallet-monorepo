import type { ReactElement } from 'react'
import { CircleAlert, RotateCw } from 'lucide-react'

import { Button } from '@safe-global/views/components/ui/button'
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from '@safe-global/views/components/ui/empty'

import { LOAD_ERRORS } from '@safe-global/views/features/spaces/components/Reports/copy'
import type { ReportsError } from '@safe-global/views/features/spaces/components/Reports/types'

/** Holds the loaded page's footprint so the layout does not jump on retry. */
export const ReportsLoadFailed = ({
  reason,
  onReload,
}: {
  reason: ReportsError
  onReload: () => void
}): ReactElement => (
  <Empty className="min-h-160 rounded-xl bg-card">
    <EmptyHeader>
      <EmptyMedia variant="icon">
        <CircleAlert />
      </EmptyMedia>
      <EmptyTitle>{LOAD_ERRORS[reason]}</EmptyTitle>
    </EmptyHeader>
    <EmptyContent>
      <Button variant="outline" onClick={onReload}>
        <RotateCw />
        Try again
      </Button>
    </EmptyContent>
  </Empty>
)
