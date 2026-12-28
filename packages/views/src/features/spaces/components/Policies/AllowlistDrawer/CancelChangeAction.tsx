import type { ReactElement, ReactNode } from 'react'
import { Button } from '@safe-global/views/components/ui/button'
import { Typography } from '@safe-global/views/components/ui/typography'

type CancelChangeActionProps = {
  label: string
  onClick?: () => void
  disabled?: boolean
  /** Why the button is disabled, or what it needs first. */
  hint?: ReactNode
}

/** The cancel of a requested change, under the panel's own action. */
const CancelChangeAction = ({ label, onClick, disabled = false, hint }: CancelChangeActionProps): ReactElement => (
  <>
    {/* A disabled secondary button only fades: the default variant gives it the disabled look of the action above. */}
    <Button
      variant={disabled ? 'default' : 'secondary'}
      className="w-full"
      onClick={onClick}
      disabled={disabled}
      data-testid="cancel-change"
    >
      {label}
    </Button>

    {hint && (
      <Typography variant="paragraph-mini" color="muted" align="center" data-testid="cancel-change-hint">
        {hint}
      </Typography>
    )}
  </>
)

export default CancelChangeAction
