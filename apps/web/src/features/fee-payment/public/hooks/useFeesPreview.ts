import { useContext, useEffect, useMemo } from 'react'
import { formatUnits } from 'ethers'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { formatVisualAmount } from '@safe-global/utils/utils/formatters'

import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { TxFlowContext } from '@/components/tx-flow/TxFlowProvider'
import { isMultisigDetailedExecutionInfo } from '@/utils/transaction-guards'
import { useCurrentChain } from '@/hooks/useChains'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useTrustedTokenBalances } from '@/hooks/loadables/useTrustedTokenBalances'
import { initialBalancesState } from '@safe-global/utils/hooks/portfolioBalances'
import useGasLimit from '@/hooks/useGasLimit'
import useGasPrice from '@/hooks/useGasPrice'
import { usePayFromSafeFeePreview } from './usePayFromSafeFeePreview'
import { getTotalFeeFormatted } from '@safe-global/utils/hooks/useDefaultGasPrice'
import { formatCurrencyMinimal } from '@safe-global/utils/utils/formatNumber'
import type { SafeTransaction } from '@safe-global/types-kit'
import { useGasTokenCandidates, type GasTokenCandidate } from '../../hooks/useGasTokenCandidates'
import { isPaidFromSafe } from '@safe-global/utils/utils/isPaidFromSafe'
import { isPayFromSafeAvailable } from '../utils/isPayFromSafeAvailable'
import {
  computeTotalOutgoing,
  getSendInGasToken,
  type TotalOutgoing,
  type TotalOutgoingLine,
} from '../../services/totalOutgoing'
import type { FeeRow } from '@safe-global/views/features/fee-payment/types'
import useCurrency from '@/hooks/useCurrency'

export type { TotalOutgoing, TotalOutgoingLine }
export type { FeeRow } from '@safe-global/views/features/fee-payment/types'

export type FeesPreviewData = {
  canCoverFees: boolean
  hasLockedFeeParams?: boolean
  /**
   * Locked confirmer state for a signed payload that did NOT go through Safe-pays setup
   * (pre-M2 queue items, or post-M2 Signer-pays multi-sig after the first signature).
   * Renders the "paid from signer" notice instead of the Safe-pays one.
   */
  isLegacySigned?: boolean
  executionFee: FeeRow
  gasFee: FeeRow
  totalOutgoing?: TotalOutgoing
  availableGasTokens?: Array<{ address: string; symbol: string; logoUri: string; fiatBalance?: string }>
  /** Address of the currently selected gas token */
  selectedGasToken?: string
  onGasTokenChange?: (address: string) => void
  loading?: boolean
  error?: boolean
  /**
   * Safe-pays only. False when the Safe's current balance of the chosen gas token is less than
   * the on-chain gas fee. We don't block signing — in a multi-sig the Safe may be topped up
   * before execution — but we surface a warning so the user is aware the tx may revert (GS013)
   * if the balance isn't covered by execution time.
   */
  safeHasEnoughGas?: boolean
  /**
   * SafeTx merged with the CGW resolved Pay from Safe fee fields (safeTxGas / baseGas / gasPrice /
   * gasToken / refundReceiver). Only set in the first-signer Safe-pays happy path when this
   * is the version that will actually be signed and simulated. Consumers (e.g. threat analysis)
   * use it to run against the same payload the user will sign, so checks like "Safe holds
   * enough gas token to cover refund" don't fall through with default zero values.
   */
  previewedSafeTx?: SafeTransaction
}

const EXECUTION_FEE: FeeRow = { label: 'Execution fee', isFree: true }

/**
 * @param options.isExecution - the executor is known, so signer-pays is estimated, while signing it is not.
 * @param options.isPayFromSafe - the Safe pays the fee, so the CGW quote is priced instead of the signer estimate.
 */
export const useFeesPreview = ({
  isExecution = false,
  isPayFromSafe = false,
}: {
  isExecution?: boolean
  isPayFromSafe?: boolean
} = {}): FeesPreviewData => {
  const { safeTx, feeGasToken, setFeeGasToken } = useContext(SafeTxContext)
  const { isProposing, txDetails } = useContext(TxFlowContext)
  // The CGW's info on the signed gas token: still known when the Safe no longer holds any of it.
  const signedGasTokenInfo = isMultisigDetailedExecutionInfo(txDetails?.detailedExecutionInfo)
    ? txDetails.detailedExecutionInfo.gasTokenInfo
    : undefined
  const { safe, safeAddress } = useSafeInfo()
  const chain = useCurrentChain()
  const [trustedBalances] = useTrustedTokenBalances()
  const balances = trustedBalances ?? initialBalancesState
  const balancesLoaded = !!trustedBalances
  const currency = useCurrency()

  const nativeSymbol = chain?.nativeCurrency.symbol ?? 'ETH'
  const nativeDecimals = chain?.nativeCurrency.decimals ?? 18

  const txPayload = safeTx
    ? {
        to: safeTx.data.to,
        value: safeTx.data.value,
        data: safeTx.data.data,
        operation: safeTx.data.operation,
      }
    : undefined

  // A payload that already carries Safe-pays fee params (signed, or proposed without signatures)
  // renders what's locked in: re-quoting would show a fee the signature doesn't commit to.
  const lockedGasToken = safeTx && isPaidFromSafe(safeTx.data) ? safeTx.data.gasToken : undefined
  const hasLockedFeeParams = lockedGasToken !== undefined

  // Signed payload that never went through Safe-pays setup — pre-M2 queue items, or post-M2
  // Signer-pays multi-sig after the first signature. The hook can't tell these apart from the
  // payload alone (both have zero gasPrice/baseGas + ZERO_ADDRESS refundReceiver), so we lock
  // the UI for confirmers regardless of how the tx got there.
  const isLegacySigned = !!safeTx && safeTx.signatures.size > 0 && !isPaidFromSafe(safeTx.data)

  const { candidates, defaultAddress, hasGasTokenList } = useGasTokenCandidates(
    hasLockedFeeParams ? undefined : txPayload,
  )

  const lockedCandidate = useMemo<GasTokenCandidate | undefined>(() => {
    if (!lockedGasToken) {
      return undefined
    }
    if (sameAddress(lockedGasToken, ZERO_ADDRESS)) {
      return {
        address: ZERO_ADDRESS,
        symbol: nativeSymbol,
        logoUri: chain?.nativeCurrency.logoUri ?? '',
        decimals: nativeDecimals,
        fiatBalance: '0',
      }
    }
    const held = balances.items.find((b) => sameAddress(b.tokenInfo.address, lockedGasToken))
    if (held) {
      return {
        address: held.tokenInfo.address,
        symbol: held.tokenInfo.symbol,
        logoUri: held.tokenInfo.logoUri,
        decimals: held.tokenInfo.decimals,
        fiatBalance: held.fiatBalance,
      }
    }
    if (signedGasTokenInfo && sameAddress(signedGasTokenInfo.address, lockedGasToken)) {
      return {
        address: lockedGasToken,
        symbol: signedGasTokenInfo.symbol,
        logoUri: signedGasTokenInfo.logoUri,
        decimals: signedGasTokenInfo.decimals,
        fiatBalance: '0',
      }
    }
    return { address: lockedGasToken, symbol: '', logoUri: '', decimals: nativeDecimals, fiatBalance: '0' }
  }, [lockedGasToken, balances.items, signedGasTokenInfo, nativeSymbol, nativeDecimals, chain?.nativeCurrency.logoUri])

  // If the user's explicit choice drops out of candidates (e.g. balance dropped to 0), forget it.
  // Skip while the candidates list is empty — that's the transient remount window (Back/Forward
  // between flow steps) where balances haven't repopulated yet, not a real "token unavailable".
  // Same while the gas tokens list is missing: an ERC-20 drops out of candidates without being unavailable.
  useEffect(() => {
    if (!feeGasToken) {
      return
    }
    if (candidates.length === 0 || !hasGasTokenList) {
      return
    }
    if (!candidates.some((c) => sameAddress(c.address, feeGasToken))) {
      setFeeGasToken(undefined)
    }
  }, [feeGasToken, candidates, hasGasTokenList, setFeeGasToken])

  const availableGasTokens = hasLockedFeeParams && lockedCandidate ? [lockedCandidate] : candidates
  const selectedAddress = lockedGasToken ?? feeGasToken ?? defaultAddress ?? ZERO_ADDRESS
  const selectedCandidate = availableGasTokens.find((c) => sameAddress(c.address, selectedAddress))
  const gasSymbol = selectedCandidate?.symbol ?? nativeSymbol
  const gasDecimals = selectedCandidate?.decimals ?? nativeDecimals

  // Without PAY_FROM_SAFE on the chain there is no quote: render signer-pays and skip the preview call.
  const feePreviewAvailable = isPayFromSafeAvailable(chain)
  const isSignerMode = !hasLockedFeeParams && (!feePreviewAvailable || !isPayFromSafe || candidates.length === 0)

  // Confirmers render the fee locked in the signed payload, not a fresh CGW quote.
  // Skip the query when the Safe holds no eligible gas token — without this the CGW endpoint
  // can still return a quote priced in native against ZERO_ADDRESS, surfacing "Pay from Safe"
  // with an empty token dropdown. The signer fallback below then takes over.
  const preview = usePayFromSafeFeePreview({
    enabled: !hasLockedFeeParams && !isSignerMode && !isLegacySigned && candidates.length > 0,
    safeTx,
    chain,
    safeAddress,
    gasToken: selectedAddress,
    numberSignatures: safe.threshold,
  })

  // Sync `feeGasToken` with the latest preview state
  //  - preview unavailable (errored / no eligible token after settling): drop the persisted
  //    selection, so no stale token is merged. The CTA is held while the quote is missing, and
  //    `mergePayFromSafeFeeParams` throws if signing is reached without it.
  //  - preview succeeded and the user hasn't picked anything yet: persist the implicit
  //    default.
  useEffect(() => {
    if (!isPayFromSafe) {
      return
    }
    if (isLegacySigned) {
      return
    }
    if (preview.isLoading || preview.isFetching) {
      return
    }

    if (preview.error || !preview.data) {
      if (feeGasToken) {
        setFeeGasToken(undefined)
      }
      return
    }
    if (!feeGasToken && defaultAddress) {
      setFeeGasToken(defaultAddress)
    }
  }, [
    isPayFromSafe,
    isLegacySigned,
    preview.isLoading,
    preview.isFetching,
    preview.error,
    preview.data,
    feeGasToken,
    defaultAddress,
    setFeeGasToken,
  ])

  // Fallback local estimation — drives the gas fee shown in the EOA fallback variant.
  // A proposer is no owner: execTransaction can't be simulated from their wallet, so skip the call.
  const { gasLimit, gasLimitError, gasLimitLoading } = useGasLimit(isProposing ? undefined : safeTx)
  const [gasPrice, gasPriceError, gasPriceLoading] = useGasPrice()
  // Without a local estimate there is no number to show, only that the executor's wallet will price it.
  const cannotEstimateLocally = isProposing || !!gasLimitError || !!gasPriceError

  // Memoize the merged signing payload so threat analysis (which receives this) doesn't
  // re-run on unrelated re-renders. Identity changes only when the CGW-resolved fee fields
  // or the underlying safeTx change.
  const previewTxData = preview.data?.txData
  const previewedSafeTx = useMemo<SafeTransaction | undefined>(() => {
    if (!previewTxData || !safeTx) {
      return undefined
    }
    return {
      data: {
        ...safeTx.data,
        safeTxGas: previewTxData.safeTxGas,
        baseGas: previewTxData.baseGas,
        gasPrice: previewTxData.gasPrice,
        gasToken: previewTxData.gasToken,
        refundReceiver: previewTxData.refundReceiver,
      },
      signatures: safeTx.signatures,
    } as SafeTransaction
  }, [safeTx, previewTxData])

  // When the chain can't quote Safe-pays fees, expose no candidates so the UI takes the same
  // locked signer-pays notice as "no eligible gas token" (PLA-1435) — otherwise the component
  // would offer a "Pay fees from: Safe" choice that can never work. Confirmers are exempt:
  // they render the fields locked in the signed payload.
  const canOfferSafePays = feePreviewAvailable || hasLockedFeeParams
  const base = {
    executionFee: EXECUTION_FEE,
    availableGasTokens: canOfferSafePays ? availableGasTokens : [],
    selectedGasToken: selectedAddress,
    onGasTokenChange: hasLockedFeeParams || !feePreviewAvailable ? undefined : setFeeGasToken,
    hasLockedFeeParams: hasLockedFeeParams || undefined,
  }

  // The fiat values wait for the Workspace currency, like every other fiat fetch
  if (!currency) {
    return {
      ...base,
      canCoverFees: true,
      gasFee: { label: 'Gas fee', currency: gasSymbol },
      loading: true,
      error: false,
    }
  }

  if (hasLockedFeeParams && safeTx) {
    const { safeTxGas, baseGas, gasPrice: signedGasPrice } = safeTx.data
    const gasFeeBaseUnits = (BigInt(safeTxGas) + BigInt(baseGas)) * BigInt(signedGasPrice)
    const gasAmount = formatVisualAmount(gasFeeBaseUnits, gasDecimals)

    const gasTokenBalance = balances.items.find((b) => sameAddress(b.tokenInfo.address, selectedAddress))
    const gasFiatUsd = gasTokenBalance
      ? Number(formatUnits(gasFeeBaseUnits, gasDecimals)) * Number(gasTokenBalance.fiatConversion)
      : 0
    // Unknown while the balances load or if they fail; once loaded, a missing token means the Safe holds none.
    const safeHasEnoughGas = gasTokenBalance
      ? BigInt(gasTokenBalance.balance) >= gasFeeBaseUnits + getSendInGasToken(safeTx, selectedAddress)
      : balancesLoaded
        ? false
        : undefined

    const totalOutgoing = computeTotalOutgoing({
      safeTx,
      gasFeeBaseUnits,
      relayCostFiat: gasFiatUsd,
      relayCostFiatCode: currency,
      nativeSymbol,
      nativeDecimals,
      gasTokenAddress: selectedAddress,
      gasSymbol,
      gasDecimals,
      balances,
    })

    return {
      ...base,
      canCoverFees: true,
      gasFee: {
        label: 'Gas fee',
        amount: gasAmount,
        currency: gasSymbol,
        // Without a balance there is no price: no fiat rather than a wrong $0.00.
        fiatAmount: gasTokenBalance ? formatCurrencyMinimal(gasFiatUsd, currency) : undefined,
      },
      totalOutgoing,
      safeHasEnoughGas,
      loading: false,
      error: false,
    }
  }

  // Signed without Safe-pays fees: locked, "Calculated at execution" until the executor is known.
  if (isLegacySigned && safeTx) {
    if ((!isExecution && safeTx.signatures.size < safe.threshold) || cannotEstimateLocally) {
      return {
        ...base,
        hasLockedFeeParams: true,
        isLegacySigned: true,
        canCoverFees: true,
        gasFee: { label: 'Gas fee', note: 'Calculated at execution' },
        loading: false,
        error: false,
      }
    }
    return {
      ...base,
      hasLockedFeeParams: true,
      isLegacySigned: true,
      canCoverFees: true,
      gasFee: {
        label: 'Gas fee',
        amount: getTotalFeeFormatted(gasPrice?.maxFeePerGas, gasLimit, chain),
        currency: nativeSymbol,
      },
      loading: !safeTx || gasLimitLoading || gasPriceLoading,
      error: false,
    }
  }

  if (isSignerMode) {
    // The gas is priced once the executor is known: not while signing, nor for a proposer or a failed estimate.
    if (!isExecution || safe.threshold > 1 || cannotEstimateLocally) {
      return {
        ...base,
        canCoverFees: true,
        gasFee: { label: 'Gas fee', note: 'Calculated at execution' },
        loading: false,
        error: false,
      }
    }

    // No total outgoing: the signer's wallet or a sponsor pays the gas, not the Safe.
    return {
      ...base,
      canCoverFees: true,
      gasFee: {
        label: 'Gas fee',
        amount: getTotalFeeFormatted(gasPrice?.maxFeePerGas, gasLimit, chain),
        currency: nativeSymbol,
      },
      loading: !safeTx || gasLimitLoading || gasPriceLoading,
      error: false,
    }
  }

  // Pending first — guards against rendering stale `preview.data` against a freshly-edited
  // `safeTx` while a refetch is in flight (RTK Query retains `data` during refetches).
  if (preview.isLoading || preview.isFetching) {
    return {
      ...base,
      canCoverFees: true,
      gasFee: { label: 'Gas fee', currency: gasSymbol },
      loading: true,
      error: false,
    }
  }

  // Happy path — fresh, error-free response.
  if (preview.data && !preview.error && safeTx) {
    const { txData, relayCost } = preview.data
    const relayCostFiat = Number(relayCost.fiatValue)
    const relayCostFiatCode = relayCost.fiatCode
    const gasFeeBaseUnits = (BigInt(txData.safeTxGas) + BigInt(txData.baseGas)) * BigInt(txData.gasPrice)
    const gasAmount = formatVisualAmount(gasFeeBaseUnits, gasDecimals)
    const gasTokenBalance = balances.items.find((b) => sameAddress(b.tokenInfo.address, selectedAddress))
    const safeHasEnoughGas = gasTokenBalance
      ? BigInt(gasTokenBalance.balance) >= gasFeeBaseUnits + getSendInGasToken(safeTx, selectedAddress)
      : false
    const totalOutgoing = computeTotalOutgoing({
      safeTx,
      gasFeeBaseUnits,
      relayCostFiat,
      relayCostFiatCode,
      nativeSymbol,
      nativeDecimals,
      gasTokenAddress: selectedAddress,
      gasSymbol,
      gasDecimals,
      balances,
    })

    return {
      ...base,
      canCoverFees: true,
      gasFee: {
        label: 'Gas fee',
        amount: gasAmount,
        currency: gasSymbol,
        fiatAmount: formatCurrencyMinimal(relayCostFiat, relayCostFiatCode),
      },
      totalOutgoing,
      safeHasEnoughGas,
      previewedSafeTx,
      loading: false,
      error: false,
    }
  }

  // Fallback — endpoint errored or not queryable.
  const fallbackLoading = !safeTx || gasLimitLoading || gasPriceLoading
  const canLocallyEstimate = !!gasLimit && !!gasPrice?.maxFeePerGas && !gasLimitError && !gasPriceError
  const fallbackAmount = getTotalFeeFormatted(gasPrice?.maxFeePerGas, gasLimit, chain)

  if (safe.threshold > 1 || (!fallbackLoading && !canLocallyEstimate)) {
    return {
      ...base,
      canCoverFees: false,
      gasFee: { label: 'Gas fee', note: 'Calculated at execution' },
      loading: false,
      error: false,
    }
  }

  return {
    ...base,
    canCoverFees: false,
    gasFee: {
      label: 'Gas fee',
      amount: fallbackAmount,
      currency: nativeSymbol,
    },
    loading: fallbackLoading,
    error: false,
  }
}
