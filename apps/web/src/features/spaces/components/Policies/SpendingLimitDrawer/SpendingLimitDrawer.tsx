import type { ReactElement } from 'react'
import type { LinkProps } from 'next/link'
import { Drawer } from '@safe-global/views/components/common/Drawer/Drawer'
import { DrawerBody } from '@safe-global/views/components/common/Drawer/components/DrawerBody'
import { useChain } from '@/hooks/useChains'
import { getBlockExplorerLink } from '@/utils/chains'
import { getPolicyIcon } from '@safe-global/views/features/spaces/components/Policies/utils/policyIcon'
import { getPolicyLabel } from '@safe-global/views/features/spaces/components/Policies/utils/policyLabel'
import { AppRoutes } from '@/config/routes'
import { buildSafeHref } from '../../../utils/safeHref'
import { useUrlSpaceId } from '@/hooks/useUrlSpaceId'
import PendingBanner from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/components/PendingBanner/PendingBanner'
import AllowlistBlockBanner from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/components/AllowlistBlockBanner/AllowlistBlockBanner'
import { joinNames } from '../SpendingLimitFlow/Summary/describePolicy'
import PendingSignatures from './components/PendingSignatures/PendingSignatures'
import PolicyOverview from './components/PolicyOverview/PolicyOverview'
import type { PolicyOverviewProps } from './components/PolicyOverview/PolicyOverview'
import SpendingLimitActions from './components/SpendingLimitActions/SpendingLimitActions'
import SpendingLimits from './components/SpendingLimits/SpendingLimits'
import PolicyDrawerHeader from '../components/PolicyDrawerHeader/PolicyDrawerHeader'
import {
  getPolicyStatus,
  type QueuedSpendingLimitPolicy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import {
  resolveSpendingLimitDrawerState,
  type ActiveDrawerPolicy,
  type PendingTxOutcome,
  type Viewer,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitDrawer/resolveState'

type SpendingLimitDrawerBaseProps = {
  open: boolean
  onClose: () => void
  viewer: Viewer
  /** The Safe the policy applies to. The overview's "applies to" row derives from it. */
  safe: { address: string; name?: string }
  overview: Omit<PolicyOverviewProps, 'appliesTo' | 'chainId' | 'enforcedBy'> & { enforcedBy: string }
  names?: Record<string, string>
  onConnectWallet: () => void
}

type ActiveSpendingLimitDrawerProps = SpendingLimitDrawerBaseProps & {
  policy: ActiveDrawerPolicy
  /** Arrives with WA-3156; without it the footer's `Edit` stays disabled. */
  onEdit?: () => void
  /** Only reachable while the policy is unenforced; without it the footer's CTA stays disabled. */
  onEnableModule?: () => void
  /** Opens the panel of the recipient allowlist that blocks some of the policy's tokens. */
  onOpenAllowlist?: () => void
}

type PendingSpendingLimitDrawerProps = SpendingLimitDrawerBaseProps & {
  policy: QueuedSpendingLimitPolicy
  transactionLink?: string
  reviewTransactionHref?: LinkProps['href']
  onRetry?: () => void
  /** Set once the queued transaction has left the queue: the panel reports why instead of offering a CTA. */
  outcome?: PendingTxOutcome
}

export type SpendingLimitDrawerProps = ActiveSpendingLimitDrawerProps | PendingSpendingLimitDrawerProps

const isPendingDrawer = (props: SpendingLimitDrawerProps): props is PendingSpendingLimitDrawerProps =>
  props.policy.status === 'pending'

const SpendingLimitDrawer = (props: SpendingLimitDrawerProps): ReactElement => {
  const { open, onClose, policy, viewer, safe, overview, names, onConnectWallet } = props
  const chain = useChain(policy.safe.chainId)
  const spaceId = useUrlSpaceId()
  // Derived here rather than asked of the caller: the policy already carries the module and the chain.
  const enforcedByHref =
    chain && policy.enforcement.via === 'module'
      ? getBlockExplorerLink(chain, policy.enforcement.moduleAddress)?.href
      : undefined

  const outcome = isPendingDrawer(props) ? props.outcome : undefined
  const state = resolveSpendingLimitDrawerState(policy, viewer, safe.name ?? 'this Safe account', outcome)
  const Icon = getPolicyIcon(policy.type)
  // A queued transaction that left the queue is no longer pending; only an executed one is on its way.
  const status = outcome ? (outcome === 'executed' ? 'activating' : null) : getPolicyStatus(policy)
  const actions = isPendingDrawer(props)
    ? {
        pending: {
          transactionLink: props.transactionLink,
          reviewTransactionHref: props.reviewTransactionHref,
          onRetry: props.onRetry,
        },
      }
    : { onEdit: props.onEdit, onEnableModule: props.onEnableModule }
  const allowlistBlock = isPendingDrawer(props) ? undefined : props.policy.allowlistBlock

  return (
    <Drawer open={open} onClose={onClose} ariaLabel={getPolicyLabel(policy)}>
      <PolicyDrawerHeader icon={Icon} title={getPolicyLabel(policy)} status={status} />

      <DrawerBody>
        <div className="flex flex-col gap-6">
          {allowlistBlock && (
            <AllowlistBlockBanner
              blocksAll={allowlistBlock.blocksAll}
              tokens={joinNames(allowlistBlock.tokens.map(({ symbol }) => symbol))}
              onOpenAllowlist={isPendingDrawer(props) ? undefined : props.onOpenAllowlist}
            />
          )}
          {state.kind !== 'active' && <PendingBanner title={state.bannerTitle} line2={state.bannerLine2} />}
          {state.kind === 'pending' && (
            <PendingSignatures safe={safe} signed={state.signed} required={state.required} />
          )}
          <SpendingLimits spenders={policy.data.spenders} names={names} showUsage={state.kind === 'active'} />
          <PolicyOverview
            {...overview}
            appliesTo={{
              ...safe,
              href: buildSafeHref(AppRoutes.settings.setup, chain?.shortName, policy.safe.address, spaceId),
            }}
            chainId={policy.safe.chainId}
            enforcedBy={state.kind === 'unenforced' ? undefined : { label: overview.enforcedBy, href: enforcedByHref }}
          />
        </div>
      </DrawerBody>

      <SpendingLimitActions state={state} onConnectWallet={onConnectWallet} {...actions} />
    </Drawer>
  )
}

export default SpendingLimitDrawer
