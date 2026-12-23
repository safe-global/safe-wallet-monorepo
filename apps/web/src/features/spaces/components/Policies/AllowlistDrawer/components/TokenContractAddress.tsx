import type { ReactElement } from 'react'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { Typography } from '@safe-global/views/components/ui/typography'
import AddressLine from '../../components/AccountIdentity/AddressLine'

/** A token's contract, short and muted like a recipient's address, so two tokens with the same symbol tell apart. */
const TokenContractAddress = ({ address, explorerHref }: { address: string; explorerHref?: string }): ReactElement => (
  <AddressLine address={address} showCopyButton explorerHref={explorerHref}>
    <Typography variant="paragraph-mini" color="muted" className="truncate font-mono">
      {shortenAddress(address)}
    </Typography>
  </AddressLine>
)

export default TokenContractAddress
