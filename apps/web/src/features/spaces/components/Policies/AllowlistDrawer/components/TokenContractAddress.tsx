import type { ReactElement } from 'react'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { Typography } from '@safe-global/views/components/ui/typography'
import AddressLine from '../../components/AccountIdentity/AddressLine'

const TokenContractAddress = ({ address, explorerHref }: { address: string; explorerHref?: string }): ReactElement => {
  const shortAddress = shortenAddress(address)

  return (
    <AddressLine
      address={address}
      showCopyButton
      copyLabel={`Copy ${shortAddress}`}
      explorerHref={explorerHref}
      explorerLabel={`View ${shortAddress} on block explorer`}
    >
      <Typography variant="paragraph-mini" color="muted" className="truncate font-mono">
        {shortAddress}
      </Typography>
    </AddressLine>
  )
}

export default TokenContractAddress
