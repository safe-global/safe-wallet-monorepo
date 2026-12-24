import type { ReactElement, ReactNode } from 'react'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { Typography } from '@safe-global/views/components/ui/typography'
import AddressLine from '@safe-global/views/features/spaces/components/Policies/components/AccountIdentity/AddressLine'

type TokenContractAddressProps = {
  address: string
  copyButton?: ReactNode
  explorerHref?: string
}

const TokenContractAddress = ({ address, copyButton, explorerHref }: TokenContractAddressProps): ReactElement => {
  const shortAddress = shortenAddress(address)

  return (
    <AddressLine
      address={address}
      copyButton={copyButton}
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
