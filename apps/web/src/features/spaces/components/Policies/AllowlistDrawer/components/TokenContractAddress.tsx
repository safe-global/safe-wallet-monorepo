import type { ReactElement } from 'react'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import TokenContractAddressView from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/TokenContractAddress'
import CopyAddressButton from '@/components/common/CopyAddressButton'

const TokenContractAddress = ({ address, explorerHref }: { address: string; explorerHref?: string }): ReactElement => (
  <TokenContractAddressView
    address={address}
    explorerHref={explorerHref}
    copyButton={
      <CopyAddressButton address={checksumAddress(address)} initialToolTipText={`Copy ${shortenAddress(address)}`} />
    }
  />
)

export default TokenContractAddress
