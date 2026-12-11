import type { ReactElement } from 'react'
import { CircleAlert, RotateCw } from 'lucide-react'

import { Button } from '@safe-global/views/components/ui/button'
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from '@safe-global/views/components/ui/empty'

/** Holds the loaded page's footprint so the layout does not jump on retry. */
export const ReportsLoadFailed = ({ onReload }: { onReload: () => void }): ReactElement => (
  <Empty className="min-h-160 rounded-xl bg-card">
    <EmptyHeader>
      <EmptyMedia variant="icon">
        <CircleAlert />
      </EmptyMedia>
      <EmptyTitle>Reports could not be loaded.</EmptyTitle>
    </EmptyHeader>
    <EmptyContent>
      <Button variant="outline" onClick={onReload}>
        <RotateCw />
        Try again
      </Button>
    </EmptyContent>
  </Empty>
)
