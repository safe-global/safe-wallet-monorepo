import type { ReactElement } from 'react'
import { DrawerFooter } from '@safe-global/views/components/common/Drawer/components/DrawerFooter'
import { Button } from '@safe-global/views/components/ui/button'
import { Typography } from '@safe-global/views/components/ui/typography'
import { EDIT_LABEL } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import {
  APPLY_LOCKED_HELPER,
  DISCARD_LABEL,
  MANAGE_LOCKED_HELPER,
  NONCE_CHECK_NOTE,
  REMOVE_GUARD_LABEL,
  REMOVE_GUARD_LOCKED_HELPER,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import type { AllowlistDrawerState } from '../resolveState'
import PolicyDrawerActions from '../../components/PolicyDrawerActions/PolicyDrawerActions'
import CopyTransactionLink from '../../SpendingLimitDrawer/components/CopyTransactionLink/CopyTransactionLink'

export type AllowlistActionsProps = {
  state: AllowlistDrawerState
  onConnectWallet: () => void
  /** Opens the edit flow; without it the button stays disabled. */
  onEdit?: () => void
  /** Requests the removal; without it the button stays disabled. */
  onRemove?: () => void
  /** Takes the guard off once a removal is applied; without it the button stays disabled. */
  onRemoveGuard?: () => void
  /** Opens the apply flow once the guard's delay is over; without it the button stays disabled. */
  onApply?: () => void
  /** Drops an expired request; without it the button stays disabled. */
  onDiscard?: () => void
  /** The disabled apply button's label while the delay runs, e.g. `Apply in 23 hours 59 minutes`. */
  applyLaterLabel?: string
  transactionLink?: string
  /** Opens the queued transaction's review; absent until the transaction has loaded. */
  onReviewTransaction?: () => void
  /** The Workspace's plan does not include policies: no button starts a transaction, and a line asks for the upgrade. */
  isLocked?: boolean
}

const AllowlistActions = ({
  state,
  onConnectWallet,
  onEdit,
  onRemove,
  onRemoveGuard,
  onApply,
  onDiscard,
  applyLaterLabel,
  transactionLink,
  onReviewTransaction,
  isLocked = false,
}: AllowlistActionsProps): ReactElement | null => {
  switch (state.action) {
    case 'connect':
      return <PolicyDrawerActions actionLabel="Connect wallet" onClick={onConnectWallet} hint={state.helper} />

    // A non-signer can do neither, so only the primary action shows, disabled with the reason.
    case 'manage':
      if (state.disabled) {
        return <PolicyDrawerActions actionLabel={EDIT_LABEL} hint={state.helper} disabled />
      }

      return (
        <DrawerFooter>
          <div className="flex flex-col gap-2">
            {isLocked && (
              <Typography variant="paragraph-mini" color="muted" align="center">
                {MANAGE_LOCKED_HELPER}
              </Typography>
            )}
            <Button className="w-full" onClick={onEdit} disabled={isLocked || !onEdit}>
              {EDIT_LABEL}
            </Button>
            <Button variant="secondary" className="w-full" onClick={onRemove} disabled={isLocked || !onRemove}>
              Remove
            </Button>
          </div>
        </DrawerFooter>
      )

    case 'remove':
      return (
        <PolicyDrawerActions
          actionLabel="Remove"
          onClick={onRemove}
          hint={isLocked && !state.disabled ? MANAGE_LOCKED_HELPER : state.helper}
          disabled={state.disabled || isLocked || !onRemove}
        />
      )

    case 'remove-guard':
      return (
        <PolicyDrawerActions
          actionLabel={REMOVE_GUARD_LABEL}
          onClick={onRemoveGuard}
          hint={isLocked && !state.disabled ? REMOVE_GUARD_LOCKED_HELPER : state.helper}
          disabled={state.disabled || isLocked || !onRemoveGuard}
        />
      )

    case 'discard':
      return (
        <PolicyDrawerActions
          actionLabel={DISCARD_LABEL}
          onClick={onDiscard}
          hint={state.helper}
          disabled={!onDiscard}
        />
      )

    case 'apply':
      return (
        <PolicyDrawerActions
          actionLabel="Review transaction"
          onClick={onApply}
          hint={isLocked && !state.disabled ? APPLY_LOCKED_HELPER : state.helper}
          disabled={state.disabled || isLocked || !onApply}
        />
      )

    case 'apply-later':
      return <PolicyDrawerActions actionLabel={applyLaterLabel ?? 'Apply'} disabled />

    case 'review':
      return (
        <PolicyDrawerActions
          actionLabel="Review transaction"
          onClick={onReviewTransaction}
          hint={state.helper}
          note={state.nonceUnknown && NONCE_CHECK_NOTE[state.nonceUnknown]}
          disabled={state.waitsForLowerNonce || !!state.nonceUnknown || !onReviewTransaction}
        />
      )

    case 'copy-link':
      return transactionLink ? <CopyTransactionLink transactionLink={transactionLink} /> : null

    case 'none':
      return null

    // A new action must pick a branch above rather than silently rendering nothing.
    default: {
      const exhaustive: never = state
      return exhaustive
    }
  }
}

export default AllowlistActions
