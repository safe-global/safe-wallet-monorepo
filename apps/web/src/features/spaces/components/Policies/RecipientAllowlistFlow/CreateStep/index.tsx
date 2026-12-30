import { useContext, useEffect, useMemo, useState, type ReactElement } from 'react'
import { useRouter } from 'next/router'
import { parseSafeScopeKey } from '@safe-global/views/components/tx-flow/safe-scope/utils'
import { useSafeScope, useSafeScopeControls } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { TxModalContext } from '@/components/tx-flow'
import { TxFlowContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import { useRecoveryCheck } from '@/features/recovery/public/hooks/useRecoveryCheck'
import { useSafeShieldForAddressPoisoning } from '@/features/safe-shield/public/hooks/useSafeShield'
import TxCard, { TxCardActions } from '@safe-global/views/components/tx-flow/common/TxCard'
import { Button } from '@safe-global/views/components/ui/button'
import { spenderDisplayName } from '../../SpendingLimitFlow/Summary/describePolicy'
import { AppRoutes } from '@/config/routes'
import { useUrlSpaceId, withSpaceIdInUrl } from '@/hooks/useUrlSpaceId'
import SafeAccountSelector from '../../SafeAccountSelector'
import { findSafeAccount } from '../../SafeAccountSelector/utils'
import SafeIdentity from '../../../../public/components/SafeIdentity'
import type { ActiveAllowlistPolicy } from '../../AllowlistDrawer/resolveState'
import { useSpacePolicies } from '../../hooks/useSpacePolicies'
import { useRecipientAllowlistSafeAccounts } from '../hooks/useRecipientAllowlistSafeAccounts'
import { useGuardStatus } from '../hooks/useGuardStatus'
import useHeldTokenAddresses from '../hooks/useHeldTokenAddresses'
import { getAllowlistSafeLabel } from '../utils/allowlistDisplay'
import { useSpendingLimitTokens } from '../hooks/useSpendingLimitTokens'
import { toSpendingLimitTokenOption } from '../utils/spendingLimitTokens'
import RecipientAllowlistForm from './RecipientAllowlistForm'
import {
  createDefaultAllowlistValues,
  type RecipientAllowlistFlowData,
  type RecipientAllowlistFormValues,
} from '../types'
import { buildAllowlistRules, getAllRecipients, isAllowlistComplete } from '../utils/allowlistForm'
import { hasAllowlistChanges, toAllowlistRules } from '../utils/allowlistEdit'
import {
  findEditableAllowlist,
  findPartlyEnabledAllowlist,
  hasAllowlist,
  markExistingAllowlists,
} from '../utils/existingAllowlists'
import RemoveAllowlistFlow from '../../RemoveAllowlistFlow'
import RemoveGuardFlow from '../../RemoveGuardFlow'
import { allowlistSizeParams } from '../../utils/allowlistTracking'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { usePoliciesClock } from '../../hooks/usePoliciesClock'
import { useIsEditMode } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/EditModeContext'
import GuardStatusBanner, {
  type GuardStatus,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/GuardStatusBanner'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import { AcknowledgementBox } from '@safe-global/views/features/spaces/components/Policies/PolicyIntroDialog'
import RecoveryBlockedWarning from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/RecoveryBlockedWarning'
import RecoveryCheck from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/RecoveryCheck'
import OpenApprovalsWarning from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/OpenApprovalsWarning'
import { NESTED_SAFES_NOTICE_TITLE } from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/constants'
import { NEXT_LABEL } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/constants'
import NestedSafesNoticeDescription from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/NestedSafesNoticeDescription'
import {
  NO_ELIGIBLE_SAFES_DESCRIPTION,
  NO_ELIGIBLE_SAFES_TITLE,
  RECOVERY_BLOCKED_ACKNOWLEDGEMENT,
  REMOVE_ALLOWLIST_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { REMOVE_GUARD_LABEL } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'

const renderGuardAddress = (address: string, name: string) => <SafeIdentity address={address} name={name} />

// A guard in one slot has to be removed first, which the banner offers
const isGuardReady = (guard: GuardStatus): boolean => guard.status === 'none' || guard.status === 'known'

const REVOKE_CASH_APP_URL = 'https://revoke.cash'

export type CreateRecipientAllowlistPolicyProps = {
  /** In a setup, called with the live allowlist of the Safe picked, which the flow then edits instead. */
  onEditAllowlist?: (policy: ActiveAllowlistPolicy) => void
}

const CreateRecipientAllowlistPolicy = ({ onEditAllowlist }: CreateRecipientAllowlistPolicyProps): ReactElement => {
  const { data, onNext } = useContext<TxFlowContextType<RecipientAllowlistFlowData>>(TxFlowContext)
  const { setTxFlow } = useContext(TxModalContext)
  const router = useRouter()
  const isEditMode = useIsEditMode()
  const baseline = data?.baseline
  const [values, setValues] = useState<RecipientAllowlistFormValues>(() => ({
    entries: (data ?? createDefaultAllowlistValues()).entries,
  }))
  // Coming back from the review, the user has confirmed it already
  const [isRecoveryAcknowledged, setIsRecoveryAcknowledged] = useState(data?.blocksRecovery === true)
  const eligible = useRecipientAllowlistSafeAccounts()
  const { isError, refetch, hasWallet, hasSelectableAccount } = eligible
  const { setScope } = useSafeScopeControls()
  const spaceId = useUrlSpaceId()
  const scope = useSafeScope()
  const scopeKey = scope?.scopeKey

  // A Safe has one allowlist: the setup offers no Safe whose allowlist it can't edit, and edits the one it can
  const spacePolicies = useSpacePolicies()
  const now = usePoliciesClock()
  const accounts = useMemo(
    () => (isEditMode ? eligible.accounts : markExistingAllowlists(eligible.accounts, spacePolicies.policies, now)),
    [isEditMode, eligible.accounts, spacePolicies.policies, now],
  )
  const isLoading = eligible.isLoading || (!isEditMode && spacePolicies.isLoading)
  const existingAllowlist =
    !isEditMode && scope
      ? findEditableAllowlist(spacePolicies.policies, { chainId: scope.chainId, address: scope.safeAddress }, now)
      : undefined
  const partlyEnabledAllowlist =
    !isEditMode && scope
      ? findPartlyEnabledAllowlist(spacePolicies.policies, { chainId: scope.chainId, address: scope.safeAddress }, now)
      : undefined
  useEffect(() => {
    if (existingAllowlist) {
      onEditAllowlist?.(existingAllowlist)
    }
  }, [existingAllowlist, onEditAllowlist])

  const selectedSafe = findSafeAccount(accounts, scopeKey)
  const target =
    selectedSafe && !selectedSafe.ineligibleReason
      ? { chainId: selectedSafe.chainId, safeAddress: selectedSafe.address }
      : undefined
  const { guard, retry } = useGuardStatus(target)

  const spendingLimits = useSpendingLimitTokens(spacePolicies)
  const heldTokens = useHeldTokenAddresses(spendingLimits.tokens.map(toSpendingLimitTokenOption))

  useSafeShieldForAddressPoisoning(getAllRecipients(values).map((recipient) => recipient.address))

  // Reset during render, not in an effect, so the remounted cards never see the old Safe's values.
  const [trackedScopeKey, setTrackedScopeKey] = useState(scopeKey)
  if (!isEditMode && trackedScopeKey !== scopeKey) {
    setTrackedScopeKey(scopeKey)
    setValues(createDefaultAllowlistValues())
    setIsRecoveryAcknowledged(false)
  }

  const rules = useMemo(() => buildAllowlistRules(heldTokens.addresses, values), [heldTokens.addresses, values])
  const recovery = useRecoveryCheck()
  // The allowlist that an edit changes blocks recovery already
  const blocksRecovery = isEditMode ? false : recovery.hasRecovery
  const isRecoveryConfirmed = blocksRecovery === false || (blocksRecovery === true && isRecoveryAcknowledged)
  const isUnchangedEdit = useMemo(
    () => baseline !== undefined && !hasAllowlistChanges(toAllowlistRules(baseline), rules),
    [baseline, rules],
  )

  const canContinue = guard !== undefined && isGuardReady(guard)
  const missingGuardSlot = guard?.status === 'partial' ? guard.missingSlot : undefined
  const allowlistToRemove =
    missingGuardSlot && partlyEnabledAllowlist?.missingGuardSlot === missingGuardSlot
      ? partlyEnabledAllowlist
      : undefined
  const replaceFlow = (flow: ReactElement) => {
    setTxFlow(undefined)
    setTimeout(() => setTxFlow(flow))
  }
  const isSpacePoliciesLoaded = !spacePolicies.isLoading && !spacePolicies.isError
  const hasNoAllowlist =
    isSpacePoliciesLoaded &&
    !!scope &&
    !hasAllowlist(spacePolicies.policies, { chainId: scope.chainId, address: scope.safeAddress })
  // Rules outlive the guard, so it can come off on its own only when the Safe has none
  const guardToRemove = missingGuardSlot === 'transaction' && hasNoAllowlist ? target : undefined
  const areTokensReady =
    !heldTokens.isLoading && !heldTokens.isError && !spendingLimits.isLoading && !spendingLimits.isError
  const canGoNext =
    canContinue && areTokensReady && isRecoveryConfirmed && isAllowlistComplete(values) && !isUnchangedEdit

  const handleNext = () => {
    if (!isEditMode) {
      trackEvent(POLICY_EVENTS.RECIPIENT_ALLOWLIST_SET, {
        [MixpanelEventParams.CHAIN_ID]: scope?.chainId,
        ...allowlistSizeParams(values),
      })
    }
    onNext({ ...values, rules, baseline, baselineGuard: data?.baselineGuard, blocksRecovery })
  }

  const isSettled = !isLoading && !isError
  const settingsHref = selectedSafe?.chain
    ? withSpaceIdInUrl(
        `${AppRoutes.settings.modules}?safe=${selectedSafe.chain.shortName}:${selectedSafe.address}`,
        spaceId,
      )
    : undefined
  const revokeAppHref = selectedSafe?.chain
    ? withSpaceIdInUrl(
        `${AppRoutes.apps.open}?safe=${selectedSafe.chain.shortName}:${selectedSafe.address}&appUrl=${encodeURIComponent(REVOKE_CASH_APP_URL)}`,
        spaceId,
      )
    : undefined
  const safeName = selectedSafe && spenderDisplayName(selectedSafe)
  const account =
    selectedSafe && target
      ? { chainId: selectedSafe.chainId, address: selectedSafe.address, label: getAllowlistSafeLabel(selectedSafe) }
      : undefined

  return (
    <TxCard>
      <div className="flex flex-col gap-5" data-testid="recipient-allowlist-create-step">
        <RecipientAllowlistForm
          values={values}
          onChange={setValues}
          heldTokens={heldTokens}
          spendingLimits={spendingLimits}
          account={account}
          showSections={!selectedSafe || canContinue}
        >
          <SafeAccountSelector
            accounts={accounts}
            value={scopeKey}
            onChange={(id) => {
              const next = parseSafeScopeKey(id)
              if (next) {
                setScope(next.chainId, next.safeAddress)
              }
            }}
            isLoading={isLoading}
            isError={isError}
            onRetry={refetch}
            hasWallet={hasWallet}
            notice={{
              title: NESTED_SAFES_NOTICE_TITLE,
              description: <NestedSafesNoticeDescription />,
            }}
            readOnly={isEditMode}
            // The read-only field needs the Safe in `accounts`; a wallet switch can drop it, and the edit must keep it
            disabled={isEditMode}
            autoFocus={!isEditMode}
            id="recipient-allowlist-safe-account"
          />

          {isSettled && hasWallet && !hasSelectableAccount && (
            <StatusAlert
              tone="warning"
              title={NO_ELIGIBLE_SAFES_TITLE}
              description={NO_ELIGIBLE_SAFES_DESCRIPTION}
              data-testid="no-eligible-safes"
            />
          )}

          {safeName && guard && (
            <GuardStatusBanner
              guard={guard}
              safeName={safeName}
              settingsLink={
                settingsHref && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setTxFlow(undefined)
                      router.push(settingsHref)
                    }}
                  >
                    Go to Safe settings
                  </Button>
                )
              }
              renderAddress={renderGuardAddress}
              onRetry={() => {
                retry()
                spacePolicies.refetch()
              }}
              hasNoAllowlist={hasNoAllowlist}
              removeAllowlistAction={
                allowlistToRemove && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      replaceFlow(
                        <RemoveAllowlistFlow
                          chainId={allowlistToRemove.safe.chainId}
                          safeAddress={allowlistToRemove.safe.address}
                          guardAddress={allowlistToRemove.enforcement.guardAddress}
                          rules={toAllowlistRules(allowlistToRemove.data.entries)}
                        />,
                      )
                    }
                    data-testid="remove-allowlist-btn"
                  >
                    {REMOVE_ALLOWLIST_LABEL}
                  </Button>
                )
              }
              removeGuardAction={
                guardToRemove && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      replaceFlow(
                        <RemoveGuardFlow chainId={guardToRemove.chainId} safeAddress={guardToRemove.safeAddress} />,
                      )
                    }
                    data-testid="remove-guard-btn"
                  >
                    {REMOVE_GUARD_LABEL}
                  </Button>
                )
              }
            />
          )}

          {account && canContinue && (
            <RecoveryCheck blocksRecovery={blocksRecovery} isError={recovery.isError} onRetry={recovery.refetch}>
              <AcknowledgementBox
                acknowledgement={{ summary: <RecoveryBlockedWarning />, label: RECOVERY_BLOCKED_ACKNOWLEDGEMENT }}
                isAcknowledged={isRecoveryAcknowledged}
                onAcknowledgedChange={setIsRecoveryAcknowledged}
              />
            </RecoveryCheck>
          )}

          {account && canContinue && (
            <OpenApprovalsWarning
              onRevoke={
                revokeAppHref
                  ? () => {
                      setTxFlow(undefined)
                      router.push(revokeAppHref)
                    }
                  : undefined
              }
            />
          )}
        </RecipientAllowlistForm>

        <TxCardActions>
          <Button type="button" size="submit" disabled={!canGoNext} onClick={handleNext} data-testid="next-btn">
            {NEXT_LABEL}
          </Button>
        </TxCardActions>
      </div>
    </TxCard>
  )
}

export default CreateRecipientAllowlistPolicy
