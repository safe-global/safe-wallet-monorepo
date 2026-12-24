import type { ReactElement, ReactNode } from 'react'
import ExplorerLinkButton from '@safe-global/views/components/common/AccountRow/ExplorerLinkButton'
import { TOOLTIP_DELAY_MS } from '@safe-global/views/components/common/AccountRow/utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'

type AddressLineProps = {
  address: string
  children: ReactNode
  copyButton?: ReactNode
  explorerHref?: string
  explorerLabel?: string
}

const AddressLine = ({
  address,
  children,
  copyButton,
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

    {copyButton}
    {explorerHref && <ExplorerLinkButton href={explorerHref} title={explorerLabel} testId="address-explorer-link" />}
  </span>
)

export default AddressLine
