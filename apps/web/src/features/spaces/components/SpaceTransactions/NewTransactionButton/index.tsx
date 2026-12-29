import type { ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { useAppDispatch } from '@/store'
import { ESafeAction, openSafeActionsModal } from '../../../public/store/safeActionsModalSlice'
import { SPACE_TRANSACTIONS_ENTRY_POINT } from '../utils'

const NewTransactionButton = ({ spaceId }: { spaceId: string }): ReactElement => {
  const dispatch = useAppDispatch()

  const onClick = () => {
    trackEvent(SPACE_EVENTS.TRANSACTION_INITIATED, {
      workspace_id: spaceId,
      action: 'new_transaction',
      entry_point: SPACE_TRANSACTIONS_ENTRY_POINT,
    })
    dispatch(openSafeActionsModal({ type: ESafeAction.NewTransaction }))
  }

  return (
    <Button onClick={onClick} aria-label="New transaction">
      <Plus />
      New
    </Button>
  )
}

export default NewTransactionButton
