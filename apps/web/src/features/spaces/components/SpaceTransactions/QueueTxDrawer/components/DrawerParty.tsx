import type { ReactElement } from 'react'
import type { QueueTxParty } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import PartyIdentity from '@safe-global/views/features/spaces/components/QueueTxDrawer/components/PartyIdentity/PartyIdentity'
import PartyInline from '@safe-global/views/features/spaces/components/QueueTxDrawer/components/PartyInline/PartyInline'
import QueuePartyAvatar from '@safe-global/views/features/spaces/components/SpaceQueue/QueuePartyAvatar'
import { useAddressBookItem } from '@/hooks/useAllAddressBooks'
import { useQueuePartyActions } from '../../QueueParty/useQueuePartyActions'

type DrawerPartyProps = {
  party: QueueTxParty
  chainId: string
  /** One line, the full address in a tooltip */
  inline?: boolean
  tag?: string
}

/** An address in a drawer row, named from the address book first, with the party card's actions */
const DrawerParty = ({ party, chainId, inline, tag }: DrawerPartyProps): ReactElement => {
  const contact = useAddressBookItem(party.address, chainId)
  const name = contact?.name || party.name || undefined
  const actions = useQueuePartyActions(party.address, chainId, !!name)
  const avatar = <QueuePartyAvatar address={party.address} logoUri={party.logoUri} size={20} />
  if (inline) {
    return (
      <PartyInline
        address={party.address}
        name={name}
        avatar={avatar}
        tag={tag}
        copied={actions.copied}
        onCopy={actions.onCopy}
      />
    )
  }
  return <PartyIdentity {...actions} address={party.address} name={name} avatar={avatar} tag={tag} />
}

export default DrawerParty
