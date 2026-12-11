import type { ReactElement } from 'react'
import { Plus } from 'lucide-react'

import { Button } from '@safe-global/views/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@safe-global/views/components/ui/empty'

export const ReportsEmpty = ({
  canAddAccounts,
  onAddAccounts,
}: {
  canAddAccounts: boolean
  onAddAccounts: () => void
}): ReactElement => (
  <Empty className="rounded-xl bg-card px-6 py-14">
    <EmptyHeader>
      <EmptyTitle>No Safe accounts yet</EmptyTitle>
      <EmptyDescription>Add Safe accounts to this Workspace to export their balances.</EmptyDescription>
    </EmptyHeader>
    {canAddAccounts && (
      <EmptyContent>
        <Button onClick={onAddAccounts}>
          <Plus />
          Add Safe accounts
        </Button>
      </EmptyContent>
    )}
  </Empty>
)
