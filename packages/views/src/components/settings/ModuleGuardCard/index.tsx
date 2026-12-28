import type { ReactNode } from 'react'
import InlineRetryError from '@safe-global/views/components/common/InlineRetryError'
import SettingsCard from '@safe-global/views/components/settings/SettingsCard'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { Typography } from '@safe-global/views/components/ui/typography'

type ModuleGuardCardProps = {
  isLoading: boolean
  hasError: boolean
  onRetry: () => void
  /** The address of the module guard and its delete button; nothing when no module guard is set */
  children?: ReactNode
  /** Below the module guard, for example why it can't be removed. */
  note?: ReactNode
}

const ModuleGuardEntry = ({ isLoading, hasError, onRetry, children, note }: ModuleGuardCardProps) => {
  if (isLoading) {
    return <Skeleton className="mt-4 h-14 w-full" />
  }

  if (hasError) {
    return (
      <div className="mt-4">
        <InlineRetryError message="Failed to load the module guard" onRetry={onRetry} />
      </div>
    )
  }

  if (!children) {
    return <Typography className="mt-4 text-muted-foreground">No module guard set</Typography>
  }

  return (
    <>
      <div className="mt-4 flex items-center justify-between rounded-md border border-[var(--color-success-dark)] bg-[var(--color-secondary-background)] p-2">
        {children}
      </div>
      {note}
    </>
  )
}

const ModuleGuardCard = (props: ModuleGuardCardProps) => {
  return (
    <SettingsCard title="Module guard">
      <div>
        <Typography>
          Module guards impose additional constraints that are checked prior to executing a module transaction. Module
          guards are potentially risky, so make sure to only use module guards from trusted sources.
        </Typography>
        <ModuleGuardEntry {...props} />
      </div>
    </SettingsCard>
  )
}

export default ModuleGuardCard
