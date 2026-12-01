import { useEffect, type ReactNode } from 'react'
import { useRouter } from 'next/router'
import { useSpacesGetOneV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { AppRoutes } from '@/config/routes'
import { formatDate } from '@safe-global/utils/utils/date'
import { highlightSafePro } from '@safe-global/views/components/common/ProHighlight'
import { useTrackOnce } from '@/services/analytics/useTrackOnce'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { SafeProNoticeModal, SafeProPendingModal } from '@safe-global/views/features/spaces/components/SafeProModals'
import useLogout from '@/hooks/useLogout'
import useWallet from '@/hooks/wallets/useWallet'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import { useCheckoutReturn, type CheckoutReturnStatus } from '../../hooks/billing/useCheckoutReturn'
import { useCurrentMembership, useIsAdmin } from '../../public/hooks/useSpaceMembers'
import { useWorkspaceLock, type WorkspaceLockReason } from '../../hooks/useWorkspaceLock'
import { claimTitle } from './ClaimTrialModal'
import ClaimTrialModal from './ClaimTrialModal'
import PlanChooserModal, { chooserCopy } from './PlanChooserModal'
import { useEnabledWizardSteps } from '../WorkspaceWizard/hooks/useEnabledWizardSteps'
import { finishSetupRoute } from '../WorkspaceWizard/steps'

export const _memberCopy = (
  reason: WorkspaceLockReason,
  trialPeriodDays: number | null,
  endedAt: number | null,
  spaceName: string,
): { title: string; body: string } => {
  if (reason === 'trial-offered' || reason === 'setup-pending') {
    return {
      title: claimTitle(trialPeriodDays),
      body: `${spaceName} is locked until an admin claims free access. Your Safe accounts remain available in My accounts.`,
    }
  }
  return {
    title:
      reason === 'payment-failed'
        ? 'Your Workspace’s last payment failed'
        : reason === 'lapsed' && endedAt !== null
          ? `Your free access ended on ${formatDate(endedAt)}`
          : chooserCopy(reason, endedAt).title,
    body: 'An admin needs to choose a plan to unlock your Workspace.\nYour Safe accounts remain available in My accounts.',
  }
}

export const CONNECTED_WALLET_NOTE =
  "Connecting a wallet doesn't change your Workspace access. To use another account, switch account."

// Statuses in which the checkout modals give the screen back to the lock.
const CHECKOUT_RELEASED_STATUSES: CheckoutReturnStatus[] = ['error', 'timeout', 'canceled']

export const _PLAN_ERROR_COPY = {
  title: 'Your plan could not be checked',
  body: 'We could not load the plan of this Workspace. Try again, or come back later, your Safe accounts remain available in My accounts.',
}

/** A member cannot act on a lapsed or failed plan; the notice is the whole of the locked flow for them. */
const MemberLockedNotice = ({
  reason,
  title,
  body,
  onBack,
}: {
  reason: WorkspaceLockReason
  title: ReactNode
  body: string
  onBack: () => void
}) => {
  const isPlanLock = reason === 'payment-failed' || reason === 'lapsed'
  useTrackOnce(SAFE_PRO_EVENTS.WORKSPACE_LOCKED_VIEWED, undefined, isPlanLock)
  const wallet = useWallet()
  const { logout } = useLogout()

  if (reason === 'lapsed') {
    return (
      <SafeProNoticeModal
        open
        title={title}
        body={body}
        onAction={onBack}
        secondaryActionLabel="Create new Workspace"
        secondaryActionHref={AppRoutes.welcome.spaces}
      />
    )
  }

  const switchAccount = () => {
    trackEvent(SPACE_EVENTS.AUTH_LOGGED_OUT, { timestamp: new Date().toISOString() })
    void logout()
  }

  return (
    <SafeProNoticeModal
      open
      title={title}
      body={wallet ? `${body}\n${CONNECTED_WALLET_NOTE}` : body}
      onAction={onBack}
      secondaryActionLabel="Switch account"
      onSecondaryAction={switchAccount}
    />
  )
}

/** A Workspace whose onboarding stopped at the checkout opens its last step, with the setup it saved. */
const FinishSetupRedirect = ({ spaceId }: { spaceId: string }) => {
  const router = useRouter()
  const steps = useEnabledWizardSteps()

  useEffect(() => {
    // Only once the flags are known: the last step depends on them.
    if (steps) void router.replace(finishSetupRoute(steps, spaceId))
  }, [steps, router, spaceId])

  // Covers the Workspace pages, as every other lock reason does, until the redirect lands.
  return <SafeProPendingModal title="Opening your Workspace setup" body="This usually takes a few seconds." />
}

/** Mounted on every Workspace page; none of the modals it shows can be dismissed. */
export default function WorkspaceLockModal({ spaceId }: { spaceId: string }) {
  const router = useRouter()
  const { isLocked, isError, retry, reason, endedAt, trialPeriodDays } = useWorkspaceLock(spaceId)
  const membership = useCurrentMembership(spaceId)
  const isAdmin = useIsAdmin(spaceId)
  const { currentData: space } = useSpacesGetOneV1Query({ id: spaceId }, { skip: !isLocked })
  // Back from a completed Stripe checkout the subscription is still propagating: the checkout modals own the screen
  // until it fails. An abandoned checkout (Back) changed nothing, so the lock shows again right away.
  const checkout = useCheckoutReturn(spaceId)
  const isConfirmingCheckout = checkout.isReturning && !CHECKOUT_RELEASED_STATUSES.includes(checkout.status)

  // Without the membership the admin check cannot be trusted yet; a non-member never gets this far (AuthState).
  if (!membership || isConfirmingCheckout) return null

  const goBack = () => void router.push(AppRoutes.welcome.accounts)

  if (isError) {
    return (
      <SafeProNoticeModal
        open
        title={_PLAN_ERROR_COPY.title}
        body={_PLAN_ERROR_COPY.body}
        actionLabel="Back to My accounts"
        onAction={goBack}
        secondaryActionLabel="Try again"
        onSecondaryAction={retry}
      />
    )
  }

  if (!isLocked) return null

  if (!isAdmin) {
    const { title, body } = _memberCopy(reason, trialPeriodDays, endedAt, space?.name ?? 'This Workspace')
    return <MemberLockedNotice reason={reason} title={highlightSafePro(title)} body={body} onBack={goBack} />
  }

  if (reason === 'setup-pending') return <FinishSetupRedirect spaceId={spaceId} />

  if (reason === 'trial-offered') return <ClaimTrialModal spaceId={spaceId} onBack={goBack} />

  return <PlanChooserModal spaceId={spaceId} reason={reason} endedAt={endedAt} onBack={goBack} />
}
