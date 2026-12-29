import type { ReactElement } from 'react'
import type { LucideIcon } from 'lucide-react'
import { DrawerHeader } from '@safe-global/views/components/common/Drawer/components/DrawerHeader'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import PolicyStatusChip from '@safe-global/views/features/spaces/components/Policies/components/PolicyStatusChip'
import AllowlistStatusTags from '@safe-global/views/features/spaces/components/Policies/components/AllowlistStatusTags'
import type { PolicyStatus } from '@safe-global/views/features/spaces/components/Policies/types'
import type { AllowlistStatusBadge } from '@safe-global/views/features/spaces/components/Policies/allowlistStatus'

export type PolicyDrawerHeaderProps = {
  icon: LucideIcon
  title: string
  /** Absent while the status is still being read, which the header fills with a skeleton; null shows no chip. */
  status?: PolicyStatus | AllowlistStatusBadge | null
}

const renderStatus = (status: PolicyDrawerHeaderProps['status']): ReactElement | undefined => {
  if (status === null) {
    return undefined
  }
  if (status === undefined) {
    return <Skeleton className="h-6 w-24 rounded-lg" data-testid="policy-status-skeleton" />
  }
  if (typeof status === 'object') {
    return <AllowlistStatusTags badge={status} />
  }
  return <PolicyStatusChip status={status} />
}

const PolicyDrawerHeader = ({ icon: Icon, title, status }: PolicyDrawerHeaderProps): ReactElement => (
  <DrawerHeader
    media={
      <div className="flex size-10 items-center justify-center rounded-lg bg-success-subtle">
        <Icon className="size-4 text-success-strong" />
      </div>
    }
    title={title}
    status={renderStatus(status)}
  />
)

export default PolicyDrawerHeader
