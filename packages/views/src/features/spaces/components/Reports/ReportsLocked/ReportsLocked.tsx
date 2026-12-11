import type { ReactElement } from 'react'
import { Lock } from 'lucide-react'

import { Button } from '@safe-global/views/components/ui/button'
import { EmptyMedia } from '@safe-global/views/components/ui/empty'
import { Typography } from '@safe-global/views/components/ui/typography'

export const ReportsLocked = ({
  canChoosePlan,
  onChoosePlan,
}: {
  canChoosePlan: boolean
  onChoosePlan: () => void
}): ReactElement => (
  <div className="rounded-xl bg-card">
    <div className="flex max-w-140 flex-col items-start gap-4 px-6 py-8">
      <EmptyMedia variant="icon" className="text-muted-foreground">
        <Lock />
      </EmptyMedia>
      <Typography variant="paragraph-bold">This Workspace is locked</Typography>
      <Typography variant="paragraph-small">
        Your Safe accounts stay free and fully yours. Balances are visible on each Safe account.
      </Typography>
      <Typography variant="paragraph-small" color="muted">
        Reports are part of Safe Pro. They return when you choose a plan.
      </Typography>
      {canChoosePlan ? (
        <Button onClick={onChoosePlan}>Choose a plan</Button>
      ) : (
        <Typography variant="paragraph-small-medium">Ask an admin to choose a plan.</Typography>
      )}
    </div>
  </div>
)
