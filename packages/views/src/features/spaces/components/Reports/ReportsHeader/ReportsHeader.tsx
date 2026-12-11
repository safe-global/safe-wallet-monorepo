import type { ReactElement } from 'react'

import { Link } from '@safe-global/views/components/ui/link'
import { Separator } from '@safe-global/views/components/ui/separator'
import { Typography } from '@safe-global/views/components/ui/typography'

/** The page title and, once there is a report, the read-only Workspace currency. */
export const ReportsHeader = ({
  currency,
  canChangeCurrency,
  onChangeCurrency,
}: {
  currency?: string
  canChangeCurrency?: boolean
  onChangeCurrency?: () => void
}): ReactElement => (
  <div className="flex flex-wrap items-start justify-between gap-4">
    <Typography variant="h2" className="font-bold leading-none tracking-tight">
      Reports
    </Typography>
    {currency && (
      <div className="flex h-10 items-center gap-2 rounded-xl bg-card px-3.5">
        <Typography variant="paragraph-small" color="muted">
          Currency
        </Typography>
        <Typography variant="paragraph-small-bold">{currency}</Typography>
        {canChangeCurrency && (
          <>
            <Separator orientation="vertical" className="my-3" />
            <Link render={<button type="button" />} className="text-sm" onClick={onChangeCurrency}>
              Change
            </Link>
          </>
        )}
      </div>
    )}
  </div>
)
