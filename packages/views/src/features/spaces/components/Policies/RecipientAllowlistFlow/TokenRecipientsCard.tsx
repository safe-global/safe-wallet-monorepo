import type { ReactElement, ReactNode } from 'react'
import { Trash2 } from 'lucide-react'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { Button } from '@safe-global/views/components/ui/button'
import { Card } from '@safe-global/views/components/ui/card'
import { Typography } from '@safe-global/views/components/ui/typography'
import {
  RECIPIENTS_FIELD_DESCRIPTION,
  RECIPIENTS_FIELD_LABEL,
  REMOVE_TOKEN_LABEL,
  TOKEN_FIELD_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'

type TokenRecipientsCardProps = {
  /** The token picker, or the token picked. */
  token: ReactNode
  /** The recipients picked, then the field that adds one, at the bottom of the card. */
  recipients: ReactNode
  /** Shows the remove button. */
  onRemove?: () => void
}

/** One token of the allowlist and the recipients it can be sent to, as a spending limit card holds one spender. */
const TokenRecipientsCard = ({ token, recipients, onRemove }: TokenRecipientsCardProps): ReactElement => (
  <Card variant="muted" size="none" radius="xl" className="relative" data-testid="allowlist-token-card">
    <div className="flex flex-col gap-4 p-4">
      {onRemove && (
        <Button
          type="button"
          variant="ghost-destructive"
          size="icon-circle"
          aria-label={REMOVE_TOKEN_LABEL}
          onClick={onRemove}
          data-testid="remove-token-btn"
          className="absolute top-2 right-2 z-10"
        >
          <Trash2 strokeWidth={ICON_STROKE} />
        </Button>
      )}

      <div className="flex flex-col gap-2">
        <Typography variant="paragraph-small-medium">{TOKEN_FIELD_LABEL}</Typography>
        {token}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-1">
          <Typography variant="paragraph-small-medium">{RECIPIENTS_FIELD_LABEL}</Typography>
          <Typography variant="paragraph-small" color="muted">
            {RECIPIENTS_FIELD_DESCRIPTION}
          </Typography>
        </div>
        {recipients}
      </div>
    </div>
  </Card>
)

export default TokenRecipientsCard
