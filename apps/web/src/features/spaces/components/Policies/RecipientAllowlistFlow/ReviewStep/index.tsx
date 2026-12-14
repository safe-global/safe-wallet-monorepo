import { useContext, useMemo, type ReactElement } from 'react'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { Typography } from '@safe-global/views/components/ui/typography'
import StatusAlert from '@safe-global/views/components/common/StatusAlert'
import AllowlistSummary from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/AllowlistSummary'
import {
  EDIT_SUMMARY_DETAILS,
  formatPolicyChangeDelayAdjective,
  getEditReviewDescription,
  getEditSummaryTitle,
  getNextSignersText,
  getRequestLimitReachedDescription,
  getUnknownFallbackHandlerDescription,
  REQUEST_LIMIT_ERROR_DESCRIPTION,
  REQUEST_LIMIT_ERROR_TITLE,
  REQUEST_LIMIT_REACHED_TITLE,
  UNKNOWN_FALLBACK_HANDLER_TITLE,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import {
  getAllowlistSafeLabel,
  toAllowlistRecipients,
  toAllowlistRuleDisplays,
  toAllowlistTokens,
} from '../utils/allowlistDisplay'
import { toAllowlistRules } from '../utils/allowlistEdit'
import type { RecipientAllowlistFlowData } from '../types'
import { REVIEW_STEP_TITLE } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/constants'
import { TxFlowContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import { TxFlowStep } from '@/components/tx-flow/TxFlowStep'
import ReviewTransaction, { type ReviewTransactionProps } from '@/components/tx/ReviewTransactionV2'
import ReviewTransactionSkeleton from '@/components/tx/ReviewTransactionV2/ReviewTransactionSkeleton'
import { usePolicyGuardDelay } from '@/features/policy-guard/public/hooks/usePolicyGuardDelay'
import { getCallConfigurations } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { isUnknownFallbackHandler } from '@/features/policy-guard/public/services/fallbackHandlers'
import { useSafeNameResolver } from '@/hooks/useAllAddressBooks'
import useSafeInfo from '@/hooks/useSafeInfo'
import useWallet from '@/hooks/wallets/useWallet'
import { findSafeAccount } from '../../SafeAccountSelector/utils'
import { joinNames, spenderDisplayName } from '../../SpendingLimitFlow/Summary/describePolicy'
import useSpendingLimitTokenOptions from '@/hooks/useSpendingLimitTokenOptions'
import { useAllowlistAddressInfo } from '../hooks/useAllowlistAddressInfo'
import { useRecipientAllowlistSafeAccounts } from '../hooks/useRecipientAllowlistSafeAccounts'
import { useAllowlistRequestLimit } from '../hooks/useAllowlistRequestLimit'
import { useContinueWithRequests } from '../../hooks/useContinueWithRequests'
import AllowlistPolicyDetails from './AllowlistPolicyDetails'
import AllowlistSetupActions from './AllowlistSetupActions'
import { getInstalledFallback } from './ruleKind'
import { useBuildAllowlistTransaction } from './useBuildAllowlistTransaction'

/** Step 2, "Confirm policy": the allowlist as the prototype's summary, then the setup calls rule by rule. */
const ReviewRecipientAllowlist = ({ children, ...props }: ReviewTransactionProps): ReactElement => {
  const { data } = useContext<TxFlowContextType<RecipientAllowlistFlowData>>(TxFlowContext)
  const { safeTxError } = useContext(SafeTxContext)
  const scope = useSafeScope()
  const chainId = scope?.chainId
  const { accounts } = useRecipientAllowlistSafeAccounts()
  const { options: tokenOptions } = useSpendingLimitTokenOptions()
  const resolveName = useSafeNameResolver()
  const { safe } = useSafeInfo()
  const wallet = useWallet()

  const rules = data?.rules
  const baseline = data?.baseline
  const baselineRules = useMemo(() => (baseline ? toAllowlistRules(baseline) : undefined), [baseline])
  const { guardState, configurations, txs, requests } = useBuildAllowlistTransaction(
    rules ?? [],
    baselineRules,
    data?.baselineGuard,
  )

  const hasInstalledGuard = guardState?.status === 'known' || guardState?.status === 'partial'
  const installedGuard = hasInstalledGuard ? guardState.guardAddress : undefined
  const delaySeconds = usePolicyGuardDelay(chainId ?? '', installedGuard)

  const requestLimit = useAllowlistRequestLimit()
  const handleSubmit = useContinueWithRequests(requestLimit.status === 'available' ? requests : undefined)

  const selected = findSafeAccount(accounts, scope?.scopeKey)

  const liveTokens = useMemo(
    () => (baseline ?? []).map(({ token }) => ({ ...token, logoUri: token.logoUri ?? undefined })),
    [baseline],
  )

  const entries = data?.entries
  const pickedTokens = useMemo(() => (entries ?? []).flatMap(({ token }) => (token ? [token] : [])), [entries])

  const recipients = useMemo(
    () => (data && chainId ? toAllowlistRecipients(data, (address) => resolveName(address, chainId)) : []),
    [data, chainId, resolveName],
  )

  const ruleDisplays = useMemo(() => {
    const knownTokens = [...pickedTokens, ...liveTokens]
    return toAllowlistRuleDisplays(rules ?? [], baselineRules, {
      toToken: (address) => toAllowlistTokens([address], tokenOptions, knownTokens)[0],
      toRecipient: (address) => {
        const picked = recipients.find((recipient) => sameAddress(recipient.address, address))
        if (picked) return picked
        const name = chainId ? resolveName(address, chainId) : ''
        return { address, name: name || undefined, isInAddressBook: Boolean(name) }
      },
    })
  }, [rules, baselineRules, tokenOptions, pickedTokens, liveTokens, recipients, chainId, resolveName])

  const otherSigners = useMemo(() => {
    if (!chainId) return ''
    const names = safe.owners
      .filter(({ value }) => !wallet || !sameAddress(value, wallet.address))
      .map(({ value }) => spenderDisplayName({ address: value, name: resolveName(value, chainId) }))
    return joinNames(names)
  }, [safe.owners, wallet, resolveName, chainId])

  const named = useMemo(() => (selected ? [selected, ...recipients] : recipients), [selected, recipients])
  const getAddressInfo = useAllowlistAddressInfo(named)

  if (!guardState && !safeTxError) {
    return (
      <TxFlowStep title={REVIEW_STEP_TITLE} hideNonce>
        <ReviewTransactionSkeleton />
      </TxFlowStep>
    )
  }

  const hasSummary = Boolean(guardState && selected && chainId)
  // Only a first setup sets the fallback handler.
  const currentFallbackHandler = scope?.safe?.fallbackHandler?.value
  const replacedFallbackHandler =
    guardState?.status === 'none' && chainId && isUnknownFallbackHandler(chainId, currentFallbackHandler)
      ? currentFallbackHandler
      : undefined

  return (
    <ReviewTransaction
      {...props}
      title={REVIEW_STEP_TITLE}
      withDecodedData={false}
      withMultisend={false}
      onSubmit={handleSubmit}
    >
      {hasSummary && selected && baseline && (
        <AllowlistSummary
          title={getEditSummaryTitle(getAllowlistSafeLabel(selected))}
          description={getEditReviewDescription(formatPolicyChangeDelayAdjective(delaySeconds))}
          details={EDIT_SUMMARY_DETAILS}
        />
      )}

      {requestLimit.status === 'reached' && (
        <StatusAlert
          tone="error"
          title={REQUEST_LIMIT_REACHED_TITLE}
          description={getRequestLimitReachedDescription(requestLimit.limit)}
          data-testid="allowlist-request-limit-reached"
        />
      )}

      {requestLimit.status === 'error' && (
        <StatusAlert
          tone="error"
          title={REQUEST_LIMIT_ERROR_TITLE}
          description={REQUEST_LIMIT_ERROR_DESCRIPTION}
          data-testid="allowlist-request-limit-error"
        />
      )}

      {replacedFallbackHandler && (
        <StatusAlert
          tone="warning"
          title={UNKNOWN_FALLBACK_HANDLER_TITLE}
          description={getUnknownFallbackHandlerDescription(replacedFallbackHandler)}
          data-testid="unknown-fallback-handler-warning"
        />
      )}

      {hasSummary && selected && (
        <AllowlistPolicyDetails
          safe={selected}
          rules={ruleDisplays}
          fallback={chainId && configurations ? getInstalledFallback(chainId, configurations) : undefined}
          isEdit={Boolean(baseline)}
        />
      )}

      {hasSummary && otherSigners && safe.threshold > 1 && (
        <Typography variant="paragraph-small" color="muted" data-testid="allowlist-next-signers">
          {getNextSignersText(otherSigners)}
        </Typography>
      )}

      {children}

      {chainId && scope?.safeAddress && txs && configurations && (
        <AllowlistSetupActions
          chainId={chainId}
          safeAddress={scope.safeAddress}
          calls={txs}
          getConfigurations={(call) => getCallConfigurations(call, configurations)}
          getAddressInfo={getAddressInfo}
        />
      )}
    </ReviewTransaction>
  )
}

export default ReviewRecipientAllowlist
