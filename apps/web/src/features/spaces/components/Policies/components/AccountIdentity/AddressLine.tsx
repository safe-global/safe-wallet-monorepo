import type { ReactElement, ReactNode } from 'react'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import ExplorerLinkButton from '@safe-global/views/components/common/AccountRow/ExplorerLinkButton'
import { TOOLTIP_DELAY_MS } from '@safe-global/views/components/common/AccountRow/utils'
import CopyAddressButton from '@/components/common/CopyAddressButton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'

type AddressLineProps = {
  address: string
  children: ReactNode
  showCopyButton?: boolean
  copyLabel?: string
  explorerHref?: string
  explorerLabel?: string
}

const AddressLine = ({
  address,
  children,
  showCopyButton,
  copyLabel,
  explorerHref,
  explorerLabel,
}: AddressLineProps): ReactElement => (
  <span className="flex min-w-0 items-center gap-1">
    <Tooltip delay={TOOLTIP_DELAY_MS} disableHoverablePopup>
      <TooltipTrigger render={<span />} className="flex min-w-0">
        {children}
      </TooltipTrigger>
      <TooltipContent className="pointer-events-none select-none font-mono">{address}</TooltipContent>
    </Tooltip>

    {showCopyButton && <CopyAddressButton address={checksumAddress(address)} initialToolTipText={copyLabel} />}
    {explorerHref && <ExplorerLinkButton href={explorerHref} title={explorerLabel} testId="address-explorer-link" />}
  </span>
)

export default AddressLine
