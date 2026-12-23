import { useCallback, useContext, useMemo, useState, type ReactElement } from 'react'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { TxModalContext } from '@/components/tx-flow'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { Typography } from '@safe-global/views/components/ui/typography'
import { usePolicyIntro } from './hooks/usePolicyIntro'
import { useNewAllowlistIds } from './hooks/useNewAllowlistIds'
import AddPolicyDialog from './AddPolicyDialog'
import {
  ADD_POLICY_OPTIONS,
  RECIPIENT_ALLOWLIST_POLICY_OPTION,
  type AddPolicyId,
} from '@safe-global/views/features/spaces/components/Policies/AddPolicyDialog/options'
import { useIsAllowlistAvailableInSpace } from '@/features/policy-guard/public/hooks/useAllowlistAvailability'
import PoliciesList from './PoliciesList'
import { SpaceLoadError, SpaceLoading } from '@safe-global/views/features/spaces/components/LoadState'
import PolicyCatalogue from './PolicyCatalogue'
import type { PolicyLock } from '@safe-global/views/features/spaces/components/Policies/policyLock'
import PolicyUpsellBanner from './PolicyUpsellBanner'
import ProposerIntroDialog from './ProposerIntroDialog'
import RecipientAllowlistFlow from './RecipientAllowlistFlow'
import { useRecipientAllowlistSafeAccounts } from './RecipientAllowlistFlow/hooks/useRecipientAllowlistSafeAccounts'
import { hasAllowlistCandidate } from './RecipientAllowlistFlow/utils/safeAccounts'
import RecipientAllowlistIntroDialog from './RecipientAllowlistIntroDialog'
import { RECIPIENT_ALLOWLIST_INTRO_SEEN_KEY } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistIntroDialog/constants'
import { PROPOSER_INTRO_SEEN_KEY } from '@safe-global/views/features/spaces/components/Policies/ProposerIntroDialog/constants'
import AllowlistDetails from './AllowlistDetails'
import PendingAllowlistDetails from './AllowlistDetails/PendingAllowlistDetails'
import ApplyAllowlistFlow, { type ApplyAllowlistFlowData } from './ApplyAllowlistFlow'
import { toAllowlistChangeId, toAllowlistId } from './utils/mapAllowlists'
import { isActiveSpendingLimit } from './utils/mapPendingPolicies'
import { toQueuedRowKey } from './hooks/useActivatingPolicies'
import { useOpenRowAfterTx } from './hooks/useOpenRowAfterTx'
import { changeRootOf, findCancelRow, findCancelledChange, isCancelRow } from './utils/allowlistCancel'
import ProposerDetails from './ProposerDetails'
import ProposerRoleFlow from './ProposerRoleFlow'
import SpendingLimitDetails from './SpendingLimitDetails'
import SpendingLimitFlow from './SpendingLimitFlow'
import EditSpendingLimitFlow from './SpendingLimitFlow/EditFlow'
import EnableSpendingLimitModuleFlow from './SpendingLimitFlow/EnableModuleFlow'
import SpendingLimitIntroDialog from './SpendingLimitIntroDialog'
import { SPENDING_LIMIT_INTRO_SEEN_KEY } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitIntroDialog/constants'
import {
  REQUEST_POLICY_FORM_HEIGHT,
  REQUEST_POLICY_FORM_URL,
  REQUEST_POLICY_FORM_WIDTH,
} from '@safe-global/views/features/spaces/components/Policies/constants'
import {
  isActiveAllowlistPolicy,
  isAllowlistPolicy,
  isPendingPolicy,
  isProposerPolicy,
  isSamePolicySafe,
  isSpendingLimitPolicy,
  type Policy,
  type PolicySafe,
  type SpendingLimitPolicy,
} from '@safe-global/views/features/spaces/components/Policies/types'

interface PoliciesProps {
  /** Supplied by the caller. The page does not fetch. */
  policies?: Policy[]
  /** What the apply flow replays for an allowlist whose guard delay has passed, keyed by row id. */
  allowlistApplyRequests?: ReadonlyMap<string, ApplyAllowlistFlowData>
  /** The queued rows whose executed change CGW now serves, by `toQueuedRowKey`. */
  servedRows?: ReadonlySet<string>
  isLoading?: boolean
  isError?: boolean
  onRetry?: () => void
  /** The populated mode's `Add policy` button. Without it the button opens the add policy dialog. */
  onAddPolicy?: () => void
  onSelectPolicy?: (policy: Policy) => void
  /**
   * Set when the plan does not include some policies: the banner shows, their tiles lead to the upgrade and the add
   * policy dialog disables them.
   */
  locked?: PolicyLock
}

const NO_SERVED_ROWS: ReadonlySet<string> = new Set()

/** The listed row of an opened policy: a change keeps its root, while the id of its row can pass to another row. */
const findListed = (opened: Policy, policies: Policy[]): Policy | undefined => {
  const root = isAllowlistPolicy(opened) ? changeRootOf(opened) : undefined
  const sameChange =
    root &&
    policies.find(
      (policy) =>
        isAllowlistPolicy(policy) &&
        changeRootOf(policy) === root &&
        isCancelRow(policy) === isCancelRow(opened) &&
        isSamePolicySafe(policy.safe, opened.safe),
    )
  return sameChange || policies.find((policy) => policy.id === opened.id)
}

/**
 * What the panel of a row that left the list opens instead: `null` closes it, `undefined` keeps it to say why the row
 * left. Once CGW serves an executed change, the panel shows what is in force on the row's Safe.
 */
const findReplacement = (
  left: Policy,
  policies: Policy[],
  servedRows: ReadonlySet<string>,
): Policy | null | undefined => {
  const isServed = isPendingPolicy(left) && servedRows.has(toQueuedRowKey(left))
  // A served cancel took its change away with it; one that left the queue any other way says so.
  if (isCancelRow(left)) {
    return isServed ? null : undefined
  }

  if (isAllowlistPolicy(left)) {
    const inForce = policies.find((policy) => policy.id === toAllowlistId(left.safe))
    // A request's row comes back in delay or says why it left, unless CGW served it.
    if (inForce && (isServed || !(isPendingPolicy(left) && left.step === 'request'))) {
      return inForce
    }
    // An applied removal takes the rules in force off the list and leaves the row that removes the guard.
    if (left.id === toAllowlistId(left.safe)) {
      return policies.find((policy) => policy.id === toAllowlistChangeId(left.safe))
    }
    if (!isServed) {
      return undefined
    }
    return policies.find((policy) => isAllowlistPolicy(policy) && isSamePolicySafe(policy.safe, left.safe)) ?? null
  }

  if (!isServed || !isSpendingLimitPolicy(left) || left.enforcement.via !== 'module') {
    return undefined
  }
  const { moduleAddress } = left.enforcement
  return (
    policies.find(
      (policy) =>
        isActiveSpendingLimit(policy) &&
        isSamePolicySafe(policy.safe, left.safe) &&
        policy.enforcement.via === 'module' &&
        sameAddress(policy.enforcement.moduleAddress, moduleAddress),
    ) ?? null
  )
}

const openRequestPolicyForm = () => {
  const left = window.screenX + Math.max(0, (window.outerWidth - REQUEST_POLICY_FORM_WIDTH) / 2)
  const top = window.screenY + Math.max(0, (window.outerHeight - REQUEST_POLICY_FORM_HEIGHT) / 2)
  const features = `popup=yes,width=${REQUEST_POLICY_FORM_WIDTH},height=${REQUEST_POLICY_FORM_HEIGHT},left=${Math.round(left)},top=${Math.round(top)},noopener,noreferrer`

  window.open(REQUEST_POLICY_FORM_URL, '_blank', features)
}

/**
 * The page has two modes. With no policies it shows the catalogue of policies that can be set up.
 * With policies it shows the list of policies already set up. Revoking the last policy removes it
 * from the CGW response, so the page returns to the catalogue. While the response is pending or
 * failed, only the heading stays and the body is the load state. A plan without some policies shows the
 * upgrade banner above either mode, and the catalogue loses its suggestion tile.
 */
const Policies = ({
  policies = [],
  allowlistApplyRequests,
  servedRows,
  isLoading = false,
  isError = false,
  onRetry,
  onAddPolicy,
  onSelectPolicy,
  locked,
}: PoliciesProps): ReactElement => {
  const { setTxFlow } = useContext(TxModalContext)
  const allowlistSafes = useRecipientAllowlistSafeAccounts()
  const hasNoAllowlistSafe =
    allowlistSafes.hasWallet &&
    !allowlistSafes.isLoading &&
    !allowlistSafes.isError &&
    !hasAllowlistCandidate(allowlistSafes.accounts)
  // Existing allowlists stay listed either way; only creating one needs a chain that enables it.
  const canCreateAllowlist = useIsAllowlistAvailableInSpace() && !hasNoAllowlistSafe
  const [isAddPolicyOpen, setIsAddPolicyOpen] = useState(false)
  const [openPolicy, setOpenPolicy] = useState<Policy | null>(null)

  const isSettled = !isLoading && !isError
  const { newIds: newAllowlistIds, dismiss: dismissNewAllowlist } = useNewAllowlistIds(policies, isSettled)

  const selectPolicy = useCallback((policy: Policy) => {
    if (isProposerPolicy(policy) || isSpendingLimitPolicy(policy) || isAllowlistPolicy(policy)) {
      setOpenPolicy(policy)
    }
  }, [])
  const openRow = onSelectPolicy ?? selectPolicy

  const openAllowlist = (allowlistId: string | undefined): (() => void) | undefined => {
    const allowlist = allowlistId ? policies.find((policy) => policy.id === allowlistId) : undefined
    return allowlist ? () => openRow(allowlist) : undefined
  }

  const closeDetails = useCallback(() => {
    if (openPolicy) {
      dismissNewAllowlist(openPolicy.id)
    }
    setOpenPolicy(null)
  }, [openPolicy, dismissNewAllowlist])

  // Read back from the list rather than freezing the row: a refetch reaches the open panel, and a
  // policy that leaves the response takes its panel with it. A pending one stays to report why it left.
  const listedPolicy = useMemo(
    () => (openPolicy ? findListed(openPolicy, policies) : undefined),
    [policies, openPolicy],
  )
  const replacement =
    openPolicy && !listedPolicy ? findReplacement(openPolicy, policies, servedRows ?? NO_SERVED_ROWS) : undefined
  if (replacement !== undefined) {
    setOpenPolicy(replacement)
  }
  const openedPolicy = listedPolicy ?? (openPolicy && isPendingPolicy(openPolicy) ? openPolicy : null)
  const isSpendingLimitLocked = locked?.lockedPolicies.includes('spending-limit')
  const isAllowlistLocked = locked?.lockedPolicies.includes('recipient-allowlist')

  const startSpendingLimitFlow = useCallback(() => setTxFlow(<SpendingLimitFlow />), [setTxFlow])

  // The panel is left open: it hides itself while the flow runs, so cancelling lands back on it.
  const editSpendingLimit = useCallback(
    (safe: PolicySafe) => setTxFlow(<EditSpendingLimitFlow safe={safe} />),
    [setTxFlow],
  )

  const enableSpendingLimitModule = useCallback(
    ({ safe, enforcement, data }: Pick<SpendingLimitPolicy, 'safe' | 'enforcement' | 'data'>) => {
      if (enforcement.via !== 'module') {
        return
      }
      setTxFlow(
        <EnableSpendingLimitModuleFlow
          safe={safe}
          moduleAddress={enforcement.moduleAddress}
          spenders={data.spenders}
        />,
      )
    },
    [setTxFlow],
  )

  const startProposerFlow = useCallback(() => {
    setTxFlow(<ProposerRoleFlow />)
  }, [setTxFlow])

  const openAfterTx = useOpenRowAfterTx(policies, { isOpen: openPolicy !== null, close: closeDetails, open: openRow })

  const startAllowlistFlow = useCallback(
    () => setTxFlow(<RecipientAllowlistFlow onSubmit={openAfterTx} />),
    [setTxFlow, openAfterTx],
  )

  const applyAllowlist = (policyId: string): (() => void) | undefined => {
    const request = allowlistApplyRequests?.get(policyId)
    const cancel = findCancelRow(policies, { id: policyId })
    // The apply takes the nonce of a queued cancel, so that only one of the two can execute.
    const nonce = cancel?.status === 'pending' ? cancel.nonce : undefined
    return request
      ? () => setTxFlow(<ApplyAllowlistFlow {...request} nonce={nonce} onSubmit={openAfterTx} />)
      : undefined
  }

  // A cancel row has no request of its own: it reads the one of the change it stops.
  const requestedConfigurationsOf = (row: Policy) => {
    const change = isCancelRow(row) ? findCancelledChange(policies, row) : row
    return change && allowlistApplyRequests?.get(change.id)?.configurations
  }

  const spendingLimitIntro = usePolicyIntro(SPENDING_LIMIT_INTRO_SEEN_KEY, startSpendingLimitFlow)
  const proposerIntro = usePolicyIntro(PROPOSER_INTRO_SEEN_KEY, startProposerFlow)
  // The owner confirms there that every other action will be blocked, so it opens before every setup
  const allowlistIntro = usePolicyIntro(RECIPIENT_ALLOWLIST_INTRO_SEEN_KEY, startAllowlistFlow, { everyTime: true })

  const handleSelect = useCallback(
    (id: AddPolicyId) => {
      switch (id) {
        case 'spending-limit':
          spendingLimitIntro.request()
          return

        case 'proposer':
          proposerIntro.request()
          return

        case 'suggestion':
          openRequestPolicyForm()
          return

        case 'recipient-allowlist':
          if (canCreateAllowlist) {
            allowlistIntro.request()
          }
          return

        // Not offered yet: ADD_POLICY_OPTIONS leaves it out.
        case 'recovery':
          return

        // A new policy id must pick a branch above rather than silently doing nothing.
        default: {
          const _exhaustive: never = id
          return _exhaustive
        }
      }
    },
    [spendingLimitIntro, proposerIntro, allowlistIntro, canCreateAllowlist],
  )

  const selectFromAddPolicyDialog = useCallback(
    (id: AddPolicyId) => {
      setIsAddPolicyOpen(false)
      handleSelect(id)
    },
    [handleSelect],
  )

  const addPolicyOptions = useMemo(
    () =>
      (canCreateAllowlist ? [RECIPIENT_ALLOWLIST_POLICY_OPTION, ...ADD_POLICY_OPTIONS] : ADD_POLICY_OPTIONS).map(
        (option) =>
          locked?.lockedPolicies.some((lockedId) => lockedId === option.id)
            ? { ...option, disabled: true, disabledTooltip: 'Upgrade to Business to set up policies.' }
            : option,
      ),
    [locked, canCreateAllowlist],
  )

  return (
    <div data-testid="policies">
      <div className="mb-6 flex flex-col gap-6">
        <Typography variant="h2" className="font-bold leading-[1] tracking-tight">
          Policies
        </Typography>

        {isSettled && (
          <Typography variant="paragraph-medium">
            Policies are rules that help you manage your Safe accounts. Set them up once and they will run onchain,
            automatically.{' '}
            <ExternalLink noIcon href={HelpCenterArticle.POLICIES}>
              Learn more
            </ExternalLink>
          </Typography>
        )}
      </div>

      {isLoading ? (
        <SpaceLoading subject="policies" testId="policies-loading" />
      ) : isError ? (
        <SpaceLoadError onReload={onRetry} testId="policies-error" />
      ) : (
        <>
          {locked && (
            <div className="mb-4">
              <PolicyUpsellBanner {...locked} />
            </div>
          )}

          {policies.length > 0 ? (
            <PoliciesList
              policies={policies}
              onAddPolicy={onAddPolicy ?? (() => setIsAddPolicyOpen(true))}
              onSelectPolicy={openRow}
            />
          ) : (
            <PolicyCatalogue onSelect={handleSelect} locked={locked} isAllowlistAvailable={canCreateAllowlist} />
          )}
        </>
      )}

      <AddPolicyDialog
        open={isAddPolicyOpen}
        onOpenChange={setIsAddPolicyOpen}
        onSelect={selectFromAddPolicyDialog}
        options={addPolicyOptions}
      />

      <SpendingLimitIntroDialog
        open={spendingLimitIntro.isOpen}
        onOpenChange={spendingLimitIntro.onOpenChange}
        onProceed={spendingLimitIntro.proceed}
      />

      <ProposerIntroDialog
        open={proposerIntro.isOpen}
        onOpenChange={proposerIntro.onOpenChange}
        onProceed={proposerIntro.proceed}
      />

      <RecipientAllowlistIntroDialog
        open={allowlistIntro.isOpen}
        onOpenChange={allowlistIntro.onOpenChange}
        onProceed={allowlistIntro.proceed}
      />

      {openedPolicy && isProposerPolicy(openedPolicy) && openedPolicy.data.proposers[0] && (
        <ProposerDetails policy={openedPolicy} proposer={openedPolicy.data.proposers[0]} onClose={closeDetails} />
      )}

      {openedPolicy && isActiveAllowlistPolicy(openedPolicy) && (
        <AllowlistDetails
          policy={openedPolicy}
          policies={policies}
          onClose={closeDetails}
          justActivated={newAllowlistIds.has(openedPolicy.id)}
          onApply={applyAllowlist(openedPolicy.id)}
          requestedConfigurations={requestedConfigurationsOf(openedPolicy)}
          isLocked={isAllowlistLocked}
          onOpenPolicy={openRow}
          onTxSubmit={openAfterTx}
        />
      )}

      {openedPolicy && isAllowlistPolicy(openedPolicy) && isPendingPolicy(openedPolicy) && (
        <PendingAllowlistDetails
          policy={openedPolicy}
          policies={policies}
          isUnlisted={!listedPolicy}
          requestedConfigurations={requestedConfigurationsOf(openedPolicy)}
          isLocked={isAllowlistLocked}
          onClose={closeDetails}
          onOpenPolicy={openRow}
          onTxSubmit={openAfterTx}
        />
      )}

      {openedPolicy && isSpendingLimitPolicy(openedPolicy) && (
        <SpendingLimitDetails
          policy={openedPolicy}
          isUnlisted={!listedPolicy}
          onClose={closeDetails}
          onEdit={isSpendingLimitLocked ? undefined : () => editSpendingLimit(openedPolicy.safe)}
          onEnableModule={isSpendingLimitLocked ? undefined : () => enableSpendingLimitModule(openedPolicy)}
          onOpenAllowlist={
            openedPolicy.status === 'active' ? openAllowlist(openedPolicy.allowlistBlock?.allowlistId) : undefined
          }
        />
      )}
    </div>
  )
}

export default Policies
