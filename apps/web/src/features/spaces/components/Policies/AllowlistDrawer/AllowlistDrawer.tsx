import type { ReactElement } from 'react'
import { Drawer } from '@safe-global/views/components/common/Drawer/Drawer'
import { DrawerBody } from '@safe-global/views/components/common/Drawer/components/DrawerBody'
import { useChain } from '@/hooks/useChains'
import { usePolicyGuardDelay } from '@/features/policy-guard/public/hooks/usePolicyGuardDelay'
import { getBlockExplorerLink } from '@/utils/chains'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { AppRoutes } from '@/config/routes'
import { buildSafeHref } from '../../../utils/safeHref'
import { useUrlSpaceId } from '@/hooks/useUrlSpaceId'
import { getPolicyIcon } from '@safe-global/views/features/spaces/components/Policies/utils/policyIcon'
import { getPolicyLabel } from '@safe-global/views/features/spaces/components/Policies/utils/policyLabel'
import { getAllowlistRecipients } from '@safe-global/views/features/spaces/components/Policies/utils/allowlistRecipients'
import { DrawerSection } from '@safe-global/views/components/common/Drawer/components/DrawerSection'
import TokenRecipientsIsland, {
  IslandRecipient,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/TokenRecipientsIsland'
import TokenIcon from '@/components/common/TokenIcon'
import PendingBanner from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/components/PendingBanner/PendingBanner'
import ConfigurationMismatchAlert from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/ConfigurationMismatchAlert'
import type { PendingAllowlistPolicy, Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import type { Viewer } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/resolveState'
import CancelNotice from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/CancelNotice'
import {
  ACTIVATED_BANNER_TITLE,
  CANCEL_LINK_LABEL,
  QUEUE_LINK_LABEL,
  TOKENS_AND_RECIPIENTS_TITLE,
  activatedBannerLine,
  applyInLabel,
  timeToSignLine,
  type AllowlistTxOutcome,
  type ApplyBannerDetails,
  type ApplyStage,
} from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import {
  formatPolicyChangeDelay,
  getReviewRecipientsLabel,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import PolicyDrawerHeader from '../components/PolicyDrawerHeader/PolicyDrawerHeader'
import PendingSignatures from '../SpendingLimitDrawer/components/PendingSignatures/PendingSignatures'
import PolicyOverview from '../SpendingLimitDrawer/components/PolicyOverview/PolicyOverview'
import { getAllowlistOutcome } from '../utils/allowlistStatus'
import { changeOperationOf } from '../utils/allowlistCancel'
import { useAllowlistStatus } from '../hooks/useAllowlistStatus'
import { usePoliciesClock } from '../hooks/usePoliciesClock'
import {
  cannotStartTransaction,
  resolveAllowlistDrawerState,
  withGuardRemovalCheck,
  type ActiveAllowlistPolicy,
  type AllowlistDrawerState,
  type GuardRemovalCheck,
  type LowerNonceCheck,
} from './resolveState'
import { withRelatedTransactions, type RelatedTransactions } from './relatedTransactions'
import { toAllowlistIslands } from '../utils/allowlistIslands'
import type { AllowlistRuleDisplay } from '../RecipientAllowlistFlow/utils/allowlistDisplay'
import AccountIdentity from '../components/AccountIdentity/AccountIdentity'
import AllowlistActions from './components/AllowlistActions'
import ChangeBadge from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/ChangeBadge'
import EthHashInfo from '@/components/common/EthHashInfo'
import { Typography } from '@safe-global/views/components/ui/typography'
import ActivatedBanner from './components/ActivatedBanner'
import FailedBanner from './components/FailedBanner'
import ApplyStatus from './components/ApplyStatus'
import UncoveredSpendingLimits from './components/UncoveredSpendingLimits'

export type QueuedTransaction = {
  safeTxHash: string
  /** It can no longer be executed. */
  isExpired: boolean
}

type AllowlistDrawerBaseProps = {
  open: boolean
  onClose: () => void
  viewer: Viewer
  /** The Safe the allowlist applies to. The overview's "Safe account" row derives from it. */
  safe: { address: string; name?: string }
  overview: { lastUpdated?: string; enforcedBy: string }
  /** Address book names keyed by address, in any casing. */
  names?: Record<string, string>
  onConnectWallet: () => void
  /** Opens the cancel flow (`invalidateRoot`) of the change the row requests or applies. */
  onCancel?: () => void
  /** The Safe's other queued transactions that change what the panel says and offers. */
  related?: RelatedTransactions
  /** Opens the panel of another row, such as the cancel queued for this row's change. */
  onOpenPolicy?: (policy: Policy) => void
  /** Opens the reject flow of the single Safe for the transaction the panel asks to clean up. */
  onReject?: () => void
  /** The Workspace's plan does not include policies, so no transaction of the allowlist can be started except a Reject. */
  isLocked?: boolean
}

type ActiveAllowlistDrawerProps = AllowlistDrawerBaseProps & {
  policy: ActiveAllowlistPolicy
  /** Opens the edit flow. */
  onEdit?: () => void
  /** Requests the removal, which deletes every rule once the guard's delay is over. */
  onRemove?: () => void
  /** Opens the guard removal, which takes the guard off both slots. */
  onRemoveGuard?: () => void
  /** Holds the guard removal back until the Safe's guard slots are read and hold no other guard. */
  guardRemovalCheck?: GuardRemovalCheck
  /** Drops an expired request. */
  onDiscard?: () => void
  /** The Safe's threshold and owner count, which the ready-to-apply banner names. */
  signatures?: ApplyBannerDetails['signatures']
  /** Opens the apply flow (`applyConfiguration`) once the guard's delay is over. */
  onApply?: () => void
  /** The first setup just became active: confirms it once at the top of the panel. */
  justActivated?: boolean
  /** The Safe's spending limits that bypass the allowlist because the guard is not in the module slot. */
  uncoveredSpendingLimitCount?: number
  /** A change to these rules is under way and has not expired, so they can't be changed again yet. */
  isChangeInProgress?: boolean
  /** The queued transaction of a change to these rules, also of an expired one: until it is gone, they can't be changed again. */
  queuedTransaction?: QueuedTransaction
}

type PendingAllowlistDrawerProps = AllowlistDrawerBaseProps & {
  /** The row as the table shows it: its status says whether the transaction executed or failed. */
  policy: PendingAllowlistPolicy
  transactionLink?: string
  /** Opens the queued transaction's review; absent until the transaction has loaded. */
  onReviewTransaction?: () => void
  /** Why a failed transaction can no longer execute, once its details have loaded. */
  failureReason?: Extract<AllowlistTxOutcome, 'replaced' | 'deleted'>
  /** A lower-nonce transaction is still in the Safe's queue, so this one cannot execute yet. Unset reads as loading. */
  isBehindLowerNonce?: LowerNonceCheck
  /** The rules from CGW hash to no root the queued request asks for, so the panel shows rules it doesn't sign. */
  isConfigurationMismatch?: boolean
}

export type AllowlistDrawerProps = ActiveAllowlistDrawerProps | PendingAllowlistDrawerProps

const isPendingDrawer = (props: AllowlistDrawerProps): props is PendingAllowlistDrawerProps =>
  props.policy.status !== 'active'

const NO_RELATED: RelatedTransactions = {}

const APPLY_STAGE: Partial<Record<AllowlistDrawerState['kind'], ApplyStage>> = {
  scheduled: 'waiting',
  'ready-to-apply': 'ready',
  'expired-request': 'expired',
}

/** A removed token allows no recipient, so it gets no label; a recipient the change removes is not counted. */
const allowedRecipientsLabel = (
  token: AllowlistRuleDisplay['token'],
  recipients: AllowlistRuleDisplay['recipients'],
): string | undefined =>
  token.change === 'removed'
    ? undefined
    : getReviewRecipientsLabel(recipients.filter(({ change }) => change !== 'removed').length)

const AllowlistDrawer = (props: AllowlistDrawerProps): ReactElement => {
  const { open, onClose, policy, viewer, safe, overview, names, onConnectWallet } = props
  const pendingProps = isPendingDrawer(props) ? props : undefined
  const activeProps = isPendingDrawer(props) ? undefined : props
  const chain = useChain(policy.safe.chainId)
  const spaceId = useUrlSpaceId()
  const guardAddress = policy.enforcement.via === 'guard' ? policy.enforcement.guardAddress : undefined
  const enforcedByHref = chain && guardAddress ? getBlockExplorerLink(chain, guardAddress)?.href : undefined
  const changeDelay = formatPolicyChangeDelay(usePolicyGuardDelay(policy.safe.chainId, guardAddress))
  // Only who could change the rules otherwise is asked to clear the queue first.
  const queuedTransaction =
    props.isLocked || cannotStartTransaction(viewer) ? undefined : activeProps?.queuedTransaction

  const now = usePoliciesClock()
  const status = useAllowlistStatus(policy)
  const outcome = pendingProps && getAllowlistOutcome(pendingProps.policy, now, pendingProps.failureReason)
  const ownState = resolveAllowlistDrawerState(
    policy,
    viewer,
    safe.name ?? 'this Safe account',
    outcome,
    now,
    changeDelay,
    pendingProps?.isBehindLowerNonce,
    activeProps?.isChangeInProgress || !!queuedTransaction,
  )
  const state = withGuardRemovalCheck(
    withRelatedTransactions(ownState, policy, viewer, props.related ?? NO_RELATED, now),
    activeProps?.guardRemovalCheck,
  )
  const notice = 'notice' in state ? state.notice : undefined
  const { onOpenPolicy } = props
  const cancel = props.related?.cancel
  const cancelLink =
    notice?.linksToCancel && cancel && onOpenPolicy
      ? { label: CANCEL_LINK_LABEL, onClick: () => onOpenPolicy(cancel) }
      : undefined
  const Icon = getPolicyIcon(policy.type)
  const scheduledChange = policy.status === 'active' ? policy.scheduledChange : undefined
  const applyStage = scheduledChange ? APPLY_STAGE[state.kind] : undefined
  const recipients = getAllowlistRecipients(policy.data)
  const operation = changeOperationOf(policy)
  // A removal that can no longer apply leaves the rules in force untouched, so none of them reads as removed.
  const isLapsedRemoval =
    operation === 'remove' && (state.kind === 'expired-request' || (state.kind === 'closed' && outcome !== 'executed'))
  const islands = toAllowlistIslands(
    isLapsedRemoval ? { entries: policy.data.baseline ?? policy.data.entries } : policy.data,
    names,
  )
  // The spending limits the allowlist misses are worth naming only while it checks the owners.
  const checksOwnerTransactions = state.kind !== 'unenforced' || activeProps?.policy.missingGuardSlot === 'module'
  const queueHref = buildSafeHref(AppRoutes.transactions.queue, chain?.shortName, policy.safe.address, spaceId)
  const txHref = buildSafeHref(AppRoutes.transactions.tx, chain?.shortName, policy.safe.address, spaceId)
  const actions = activeProps
    ? {
        onEdit: activeProps.onEdit,
        onRemove: activeProps.onRemove,
        onRemoveGuard: activeProps.onRemoveGuard,
        onApply: activeProps.onApply,
        onDiscard: activeProps.onDiscard,
        queuedChange:
          queuedTransaction && txHref
            ? {
                href: { ...txHref, query: { ...txHref.query, id: queuedTransaction.safeTxHash } },
                isExpired: queuedTransaction.isExpired,
              }
            : undefined,
        applyLaterLabel: scheduledChange ? applyInLabel(scheduledChange.appliesAt, now) : undefined,
      }
    : { transactionLink: pendingProps?.transactionLink, onReviewTransaction: pendingProps?.onReviewTransaction }

  return (
    <Drawer open={open} onClose={onClose} ariaLabel={getPolicyLabel(policy)}>
      <PolicyDrawerHeader icon={Icon} title={getPolicyLabel(policy)} status={status} />

      <DrawerBody>
        <div className="flex flex-col gap-6">
          {pendingProps?.isConfigurationMismatch && <ConfigurationMismatchAlert />}
          {state.kind === 'pending' && (
            <>
              <PendingBanner
                title={state.bannerTitle}
                line2={state.bannerLine2}
                link={state.waitsForLowerNonce && queueHref ? { label: QUEUE_LINK_LABEL, href: queueHref } : undefined}
              />
              <PendingSignatures
                safe={safe}
                signed={state.signed}
                required={state.required}
                timeToSign={
                  policy.status === 'pending' && policy.expiresAt ? timeToSignLine(policy.expiresAt, now) : undefined
                }
              />
            </>
          )}
          {(state.kind === 'unenforced' || state.kind === 'remove-guard') && (
            <PendingBanner title={state.bannerTitle} line2={state.bannerLine2} />
          )}
          {state.kind === 'active' && activeProps?.justActivated && (
            <ActivatedBanner
              title={ACTIVATED_BANNER_TITLE}
              line2={activatedBannerLine(safe.name ?? 'This Safe account', recipients.length, changeDelay)}
            />
          )}
          {applyStage && scheduledChange && (
            <ApplyStatus
              stage={applyStage}
              change={scheduledChange}
              safe={safe}
              signatures={activeProps?.signatures}
              nowMs={now}
            />
          )}
          {notice && <CancelNotice lines={notice.lines} link={cancelLink} />}
          {ownState.kind === 'closed' &&
            (status.state === 'failed' ? (
              <FailedBanner title={ownState.bannerTitle} line2={ownState.bannerLine2} />
            ) : (
              <PendingBanner title={ownState.bannerTitle} line2={ownState.bannerLine2} />
            ))}
          {state.kind !== 'remove-guard' && islands.length > 0 && (
            <DrawerSection title={TOKENS_AND_RECIPIENTS_TITLE}>
              <div className="flex flex-col gap-3">
                {islands.map(({ token, recipients: tokenRecipients }) => (
                  <TokenRecipientsIsland
                    key={token.address}
                    icon={<TokenIcon logoUri={token.logoUri} tokenSymbol={token.symbol} size={24} />}
                    symbol={token.symbol}
                    shortAddressValue={
                      !sameAddress(token.address, ZERO_ADDRESS) && (
                        <Typography as="div" variant="paragraph-mini" color="muted" className="font-mono">
                          <EthHashInfo
                            address={token.address}
                            chainId={policy.safe.chainId}
                            showAvatar={false}
                            showPrefix={false}
                            showName={false}
                            showCopyButton
                            hasExplorer
                            showAddressTooltip
                          />
                        </Typography>
                      )
                    }
                    isRemoved={token.change === 'removed'}
                    isTitled
                    recipientsLabel={allowedRecipientsLabel(token, tokenRecipients)}
                    badge={token.change && <ChangeBadge change={token.change} />}
                  >
                    {tokenRecipients.map(({ address, name, change }) => (
                      <IslandRecipient
                        key={address}
                        isRemoved={change === 'removed'}
                        badge={change && <ChangeBadge change={change} />}
                      >
                        <AccountIdentity address={address} name={name} showCopyButton />
                      </IslandRecipient>
                    ))}
                  </TokenRecipientsIsland>
                ))}
              </div>
            </DrawerSection>
          )}
          {!applyStage && checksOwnerTransactions && !!activeProps?.uncoveredSpendingLimitCount && (
            <UncoveredSpendingLimits count={activeProps.uncoveredSpendingLimitCount} />
          )}
          {!applyStage && (
            <PolicyOverview
              {...overview}
              appliesTo={{
                ...safe,
                href: buildSafeHref(AppRoutes.settings.setup, chain?.shortName, policy.safe.address, spaceId),
              }}
              chainId={policy.safe.chainId}
              enforcedBy={
                state.kind === 'unenforced' ? undefined : { label: overview.enforcedBy, href: enforcedByHref }
              }
            />
          )}
        </div>
      </DrawerBody>

      <AllowlistActions
        state={state}
        onConnectWallet={onConnectWallet}
        onCancel={props.onCancel}
        onReject={props.onReject}
        isLocked={props.isLocked}
        {...actions}
      />
    </Drawer>
  )
}

export default AllowlistDrawer
