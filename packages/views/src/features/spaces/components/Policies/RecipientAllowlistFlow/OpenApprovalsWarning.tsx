import type { ReactElement } from 'react'
import { ArrowUpRight, InfoIcon } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import {
  OPEN_APPROVALS_DESCRIPTION,
  OPEN_APPROVALS_DETAILS,
  OPEN_APPROVALS_DETAILS_LABEL,
  OPEN_APPROVALS_TITLE,
  REVOKE_APPROVALS_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'

type OpenApprovalsWarningProps = {
  /** Leaves the setup for Revoke.cash, where the Safe's approvals are revoked */
  onRevoke?: () => void
}

const OpenApprovalsWarning = ({ onRevoke }: OpenApprovalsWarningProps): ReactElement => (
  <StatusAlert
    tone="warning"
    title={OPEN_APPROVALS_TITLE}
    description={
      <>
        {OPEN_APPROVALS_DESCRIPTION}
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-label={OPEN_APPROVALS_DETAILS_LABEL}
                className="ml-1 inline-flex cursor-pointer align-[-2px] text-muted-foreground hover:text-foreground"
              />
            }
          >
            <InfoIcon className="size-3.5" aria-hidden />
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">{OPEN_APPROVALS_DETAILS}</TooltipContent>
        </Tooltip>
      </>
    }
    action={
      onRevoke && (
        <Button variant="outline" onClick={onRevoke}>
          {REVOKE_APPROVALS_LABEL}
          <ArrowUpRight aria-hidden />
        </Button>
      )
    }
    data-testid="open-approvals-warning"
  />
)

export default OpenApprovalsWarning
