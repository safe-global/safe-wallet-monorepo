import type { QueueTxParty, QueueTxRow } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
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

const namedRow = (row: QueueTxRow, resolveName: ResolveName): QueueTxRow =>
  row.value.kind === 'party' ? { ...row, value: { ...row.value, party: named(row.value.party, resolveName) } } : row

const namedAction = (action: BatchAction, resolveName: ResolveName): BatchAction => ({
  ...action,
  to: named(action.to, resolveName),
  parameters: action.parameters.map((row) => namedRow(row, resolveName)),
  transfer: action.transfer && { ...action.transfer, recipient: named(action.transfer.recipient, resolveName) },
})

/** Names a batch's actions from the address book, for the titles that show a name as plain text */
export const withAddressBookNames = (typeSection: TypeSectionProps, resolveName: ResolveName): TypeSectionProps => {
  if (typeSection.kind !== TypeSectionKind.BATCH || typeSection.actions.state !== 'ready') return typeSection
  return {
    ...typeSection,
    actions: { ...typeSection.actions, items: typeSection.actions.items.map((item) => namedAction(item, resolveName)) },
  }
}
