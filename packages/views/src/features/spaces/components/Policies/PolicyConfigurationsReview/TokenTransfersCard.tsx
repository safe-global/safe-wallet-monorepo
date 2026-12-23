import type { ReactElement } from 'react'
import TokenRecipientsIsland, {
  IslandRecipient,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/TokenRecipientsIsland'
import ChangeMarker from './ChangeMarker'
import ContractData from './ContractData'
import type { ReviewTokenTransfers } from './types'

/** One token and the recipients it can be sent to, each marked with what the change does to it. */
const TokenTransfersCard = ({
  symbol,
  address,
  addressValue,
  icon,
  change,
  recipients,
  contractData,
}: Omit<ReviewTokenTransfers, 'id'>): ReactElement => (
  <div data-testid="allowlist-rule">
    <TokenRecipientsIsland
      icon={icon}
      symbol={symbol}
      address={address}
      addressValue={addressValue}
      badge={<ChangeMarker change={change} />}
    >
      {recipients.map((recipient, index) => (
        <IslandRecipient key={`${recipient.address}-${index}`} badge={<ChangeMarker change={recipient.change} />}>
          {recipient.identity}
        </IslandRecipient>
      ))}
      <li>
        <ContractData>{contractData}</ContractData>
      </li>
    </TokenRecipientsIsland>
  </div>
)

export default TokenTransfersCard
