import type { QueueTxParty } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import {
  TypeSectionKind,
  type BatchAction,
  type TypeSectionProps,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'

type ResolveName = (address: string) => string | undefined

/** The address book name first, as the transaction details do, then the gateway's */
const named = (party: QueueTxParty, resolveName: ResolveName): QueueTxParty => {
  const name = resolveName(party.address)
  return name ? { ...party, name } : party
}

const namedAction = (action: BatchAction, resolveName: ResolveName): BatchAction => ({
  ...action,
  to: named(action.to, resolveName),
  transfer: action.transfer && { ...action.transfer, recipient: named(action.transfer.recipient, resolveName) },
})

/** Names each action's contract and recipient from the address book, for the row titles that show a name as plain text */
export const withAddressBookNames = (typeSection: TypeSectionProps, resolveName: ResolveName): TypeSectionProps => {
  if (typeSection.kind !== TypeSectionKind.BATCH || typeSection.actions.state !== 'ready') {
    return typeSection
  }
  return {
    ...typeSection,
    actions: { ...typeSection.actions, items: typeSection.actions.items.map((item) => namedAction(item, resolveName)) },
  }
}
