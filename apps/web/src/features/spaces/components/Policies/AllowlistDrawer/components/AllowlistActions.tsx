import type { ReactElement } from 'react'
import NextLink, { type LinkProps } from 'next/link'
import { DrawerFooter } from '@safe-global/views/components/common/Drawer/components/DrawerFooter'
import { Button } from '@safe-global/views/components/ui/button'
import { Link } from '@safe-global/views/components/ui/link'
import { Typography } from '@safe-global/views/components/ui/typography'
import { EDIT_LABEL } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import CancelChangeAction from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/CancelChangeAction'
import {
  APPLY_LOCKED_HELPER,
  APPLY_OR_CANCEL_LOCKED_HELPER,
  CANCEL_LABEL,
  CANCEL_LOCKED_HELPER,
  DISCARD_LABEL,
  DISCARD_LOCKED_HELPER,
  MANAGE_LOCKED_HELPER,
  QUEUE_CHECK_NOTE,
  QUEUED_CHANGE_NOTE,
  REJECT_TRANSACTION_LABEL,
  REMOVE_GUARD_LABEL,
  REMOVE_GUARD_LOCKED_HELPER,
  VIEW_TRANSACTION_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import type {
  AllowlistDrawerState,
  AllowlistPendingDrawerState,
  CancelAction,
  ExpiredRequestDrawerState,
  ReadyToApplyDrawerState,
} from '../resolveState'
import PolicyDrawerActions from '../../components/PolicyDrawerActions/PolicyDrawerActions'
import type { PolicyDrawerActionsProps } from '../../components/PolicyDrawerActions/PolicyDrawerActions'
import CopyTransactionLink from '../../SpendingLimitDrawer/components/CopyTransactionLink/CopyTransactionLink'

export type AllowlistActionsProps = {
  state: AllowlistDrawerState
  onConnectWallet: () => void
  /** Opens the edit flow; without it the button stays disabled. */
  onEdit?: () => void
  /** Requests the removal; without it the button stays disabled. */
  onRemove?: () => void
  /** The page of the allowlist's queued transaction; while set, Edit and Remove are disabled with a link to it. */
  queuedTxHref?: LinkProps['href']
  /** Opens the guard removal; without it the button stays disabled. */
  onRemoveGuard?: () => void
  /** Opens the apply flow once the guard's delay is over; without it the button stays disabled. */
  onApply?: () => void
  /** Drops an expired request; without it the button stays disabled. */
  onDiscard?: () => void
  /** Opens the reject flow of the single Safe for the transaction to clean up; without it the button stays disabled. */
  onReject?: () => void
  /** Opens the cancel flow of a requested change; without it the cancel is not offered. */
  onCancel?: () => void
  /** The disabled apply button's label while the delay runs, e.g. `Apply in 23 hours 59 minutes`. */
  applyLaterLabel?: string
  transactionLink?: string
  /** Opens the queued transaction's review; absent until the transaction has loaded. */
  onReviewTransaction?: () => void
  /** The Workspace's plan does not include policies: only Reject, which removes a queued transaction, starts one, and a line asks for the upgrade. */
  isLocked?: boolean
}

type CancelProps = Pick<AllowlistActionsProps, 'onConnectWallet' | 'onCancel' | 'isLocked'> & { cancel: CancelAction }

const RequestedChangeCancel = ({ cancel, onConnectWallet, onCancel, isLocked }: CancelProps): ReactElement => {
  if (cancel.action === 'connect') {
    return <CancelChangeAction label="Connect wallet" onClick={onConnectWallet} hint={cancel.helper} />
  }

  return (
    <CancelChangeAction
      label={CANCEL_LABEL[cancel.change]}
      onClick={onCancel}
      disabled={cancel.disabled || isLocked}
      hint={isLocked && !cancel.disabled ? CANCEL_LOCKED_HELPER[cancel.change] : cancel.helper}
    />
  )
}

const renderCancel = (
  cancel: CancelAction | undefined,
  props: Omit<CancelProps, 'cancel'>,
): ReactElement | undefined => {
  if (!cancel || (cancel.action === 'cancel' && !props.onCancel)) {
    return undefined
  }

  return <RequestedChangeCancel cancel={cancel} {...props} />
}

const QueuedChangeNote = ({ href }: { href: LinkProps['href'] }): ReactElement => (
  <span data-testid="queued-change-note">
    {QUEUED_CHANGE_NOTE}{' '}
    <Link render={<NextLink href={href} />} variant="inherit" className="underline">
      {VIEW_TRANSACTION_LABEL}
    </Link>
  </span>
)

type ManageProps = Pick<AllowlistActionsProps, 'onEdit' | 'onRemove' | 'isLocked'> & { queuedNote?: ReactElement }

const ManageActions = ({ onEdit, onRemove, isLocked, queuedNote }: ManageProps): ReactElement => {
  const isDisabled = isLocked || !!queuedNote
  const isRemoveDisabled = isDisabled || !onRemove

  return (
    <DrawerFooter hint={queuedNote}>
      <div className="flex flex-col gap-2">
        {isLocked && !queuedNote && (
          <Typography variant="paragraph-mini" color="muted" align="center">
            {MANAGE_LOCKED_HELPER}
          </Typography>
        )}
        <Button className="w-full" onClick={onEdit} disabled={isDisabled || !onEdit}>
          {EDIT_LABEL}
        </Button>
        {/* A disabled secondary button still reacts to hover: the default variant gives it the disabled look of Edit. */}
        <Button
          variant={isRemoveDisabled ? 'default' : 'secondary'}
          className="w-full"
          onClick={onRemove}
          disabled={isRemoveDisabled}
        >
          Remove
        </Button>
      </div>
    </DrawerFooter>
  )
}

type ApplyProps = Pick<AllowlistActionsProps, 'onApply' | 'onCancel' | 'isLocked'> & { state: ReadyToApplyDrawerState }

const applyHint = (state: ReadyToApplyDrawerState, isLocked: boolean | undefined): string | undefined => {
  if (!isLocked || state.disabled) {
    return state.helper
  }

  return state.cancel ? APPLY_OR_CANCEL_LOCKED_HELPER : APPLY_LOCKED_HELPER
}

const ApplyActions = ({ state, onApply, onCancel, isLocked }: ApplyProps): ReactElement => (
  <PolicyDrawerActions
    actionLabel="Review transaction"
    onClick={onApply}
    hint={applyHint(state, isLocked)}
    disabled={state.disabled || isLocked || !onApply}
  >
    {state.cancel && onCancel && (
      <CancelChangeAction
        label={CANCEL_LABEL[state.cancel.change]}
        onClick={onCancel}
        disabled={state.cancel.disabled || isLocked}
      />
    )}
  </PolicyDrawerActions>
)

type HandlerActionProps = Pick<PolicyDrawerActionsProps, 'onClick' | 'hint' | 'disabled'> & { label: string }

const HandlerAction = ({ label, onClick, hint, disabled }: HandlerActionProps): ReactElement => (
  <PolicyDrawerActions actionLabel={label} onClick={onClick} hint={hint} disabled={disabled || !onClick} />
)

type DiscardProps = Pick<AllowlistActionsProps, 'onDiscard' | 'isLocked'> & { state: ExpiredRequestDrawerState }

const DiscardAction = ({ state, onDiscard, isLocked }: DiscardProps): ReactElement => (
  <HandlerAction
    label={DISCARD_LABEL}
    onClick={onDiscard}
    hint={isLocked && !state.disabled ? DISCARD_LOCKED_HELPER : state.helper}
    disabled={state.disabled || isLocked}
  />
)

const AllowlistActions = ({
  state,
  onConnectWallet,
  onEdit,
  onRemove,
  queuedTxHref,
  onRemoveGuard,
  onApply,
  onDiscard,
  onReject,
  onCancel,
  applyLaterLabel,
  transactionLink,
  onReviewTransaction,
  isLocked = false,
}: AllowlistActionsProps): ReactElement | null => {
  const queuedNote = queuedTxHref ? <QueuedChangeNote href={queuedTxHref} /> : undefined
  const cancelProps = { onConnectWallet, onCancel, isLocked }

  // A queued transaction offers at most one of the two: the cancel of its change, or its own clean-up.
  const renderSecondAction = (pending: AllowlistPendingDrawerState): ReactElement | undefined =>
    pending.reject ? (
      <CancelChangeAction label={REJECT_TRANSACTION_LABEL} onClick={onReject} disabled={!onReject} />
    ) : (
      renderCancel(pending.cancel, cancelProps)
    )

  switch (state.action) {
    case 'connect':
      return <PolicyDrawerActions actionLabel="Connect wallet" onClick={onConnectWallet} hint={state.helper} />

    // A non-signer can do neither, so only the primary action shows, disabled with the reason.
    case 'manage':
      if (state.disabled && !queuedNote) {
        return <PolicyDrawerActions actionLabel={EDIT_LABEL} hint={state.helper} disabled />
      }

      return <ManageActions onEdit={onEdit} onRemove={onRemove} isLocked={isLocked} queuedNote={queuedNote} />

    case 'remove':
      return (
        <PolicyDrawerActions
          actionLabel="Remove"
          onClick={onRemove}
          hint={queuedNote ?? (isLocked && !state.disabled ? MANAGE_LOCKED_HELPER : state.helper)}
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
      return <DiscardAction state={state} onDiscard={onDiscard} isLocked={isLocked} />

    case 'reject':
      return (
        <HandlerAction
          label={REJECT_TRANSACTION_LABEL}
          onClick={onReject}
          hint={state.helper}
          disabled={state.disabled}
        />
      )

    case 'apply':
      return <ApplyActions state={state} onApply={onApply} onCancel={onCancel} isLocked={isLocked} />

    case 'apply-later':
      return (
        <PolicyDrawerActions actionLabel={applyLaterLabel ?? 'Apply'} disabled>
          {renderCancel(state.cancel, cancelProps)}
        </PolicyDrawerActions>
      )

    case 'review':
      return (
        <PolicyDrawerActions
          actionLabel="Review transaction"
          onClick={onReviewTransaction}
          hint={state.helper}
          note={state.nonceUnknown && QUEUE_CHECK_NOTE[state.nonceUnknown]}
          disabled={state.disabled || state.waitsForLowerNonce || !!state.nonceUnknown || !onReviewTransaction}
        >
          {renderSecondAction(state)}
        </PolicyDrawerActions>
      )

    case 'copy-link': {
      const second = renderSecondAction(state)
      if (transactionLink) {
        return <CopyTransactionLink transactionLink={transactionLink}>{second}</CopyTransactionLink>
      }

      return second ? <DrawerFooter>{second}</DrawerFooter> : null
    }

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
