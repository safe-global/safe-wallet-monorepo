import type { TransactionDetails, Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import useIsExpiredSwap from '@/features/swap/public/hooks/useIsExpiredSwap'
import { type ReactElement, useEffect, useRef, useState, useMemo } from 'react'
import { Spinner } from '@safe-global/views/components/ui/spinner'

import TxSigners from '@/components/transactions/TxSigners'
import Summary from '@/components/transactions/TxDetails/Summary'
import TxData from '@/components/transactions/TxDetails/TxData'
import useChainId from '@/hooks/useChainId'
import useProposers from '@/hooks/useProposers'
import {
  isAwaitingExecution,
  isOrderTxInfo,
  isModuleDetailedExecutionInfo,
  isModuleExecutionInfo,
  isMultiSendTxInfo,
  isMultisigDetailedExecutionInfo,
  isMultisigExecutionInfo,
  isOpenSwapOrder,
  isTxQueued,
  isCustomTxInfo,
  isBridgeOrderTxInfo,
  isLifiSwapTxInfo,
} from '@/utils/transaction-guards'
import { InfoDetails } from '@safe-global/views/components/transactions/InfoDetails'
import NamedAddressInfo from '@/components/common/NamedAddressInfo'
import classNames from 'classnames'
import css from './styles.module.css'
import { Card } from '@safe-global/views/components/ui/card'
import ErrorMessage from '@/components/tx/ErrorMessage'
import ParsingErrorBoundary from '@/components/common/ObservabilityErrorBoundary/ParsingErrorBoundary'
import ExecuteTxButton from '@/components/transactions/ExecuteTxButton'
import SignTxButton from '@/components/transactions/SignTxButton'
import RejectTxButton from '@/components/transactions/RejectTxButton'
import { UnsignedWarning } from '@/components/transactions/Warning'
import Multisend from '@/components/transactions/TxDetails/TxData/DecodedData/Multisend'
import useSafeInfo from '@/hooks/useSafeInfo'
import useIsPending from '@/hooks/useIsPending'
import { isImitation, isTrustedTx } from '@/utils/transactions'
import { useHasFeature } from '@/hooks/useChains'
import { useTransactionsGetTransactionByIdV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import { POLLING_INTERVAL } from '@/config/constants'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import DecodedData from './TxData/DecodedData'
import { QueuedTxSimulation } from '../QueuedTxSimulation'
import { useIsSafenetChecksEnabled } from '@/features/safenet-checks/public/hooks/useIsSafenetChecksEnabled'
import TxNote from '@/features/tx-notes/public/components/TxNote'
import SafenetDetailsCard from '@/features/safenet-checks/public/components/SafenetDetailsCard'
import HnSecuritySection from '@/features/hypernative/public/components/HnSecuritySection'
import { useHasPolicyGuardCall } from '@/features/policy-guard/public/hooks/useHasPolicyGuardCall'
import { toMetaTransactionData } from '@/features/policy-guard/public/services/transactionCalls'
import PolicyGuardRules from '@/features/spaces/public/components/PolicyGuardRules'
import MethodCall from './TxData/DecodedData/MethodCall'

export const NOT_AVAILABLE = 'n/a'

type TxDetailsProps = {
  txSummary: Transaction
  txDetails: TransactionDetails
}

const TxDetailsBlock = ({ txSummary, txDetails }: TxDetailsProps): ReactElement => {
  const isPending = useIsPending(txSummary.id)
  const hasDefaultTokenlist = useHasFeature(FEATURES.DEFAULT_TOKENLIST)
  const isQueue = isTxQueued(txSummary.txStatus)
  const awaitingExecution = isAwaitingExecution(txSummary.txStatus)
  const { data: proposersData } = useProposers()

  // Used to check if the decoded data was rendered inside the TxData component
  // If it was, we hide the decoded data in the Summary to avoid showing it twice
  const decodedDataRef = useRef(null)
  const [isDecodedDataVisible, setIsDecodedDataVisible] = useState(false)

  const isUnsigned =
    isMultisigExecutionInfo(txSummary.executionInfo) && txSummary.executionInfo.confirmationsSubmitted === 0

  const isUntrusted =
    isMultisigDetailedExecutionInfo(txDetails.detailedExecutionInfo) && !txDetails.detailedExecutionInfo.trusted

  // If we have no token list we always trust the transfer
  const isTrustedTransfer = !hasDefaultTokenlist || isTrustedTx(txSummary)
  const isImitationTransaction = isImitation(txSummary)

  let proposer: string | undefined
  let safeTxHash: string | undefined
  let proposedByDelegate
  if (isMultisigDetailedExecutionInfo(txDetails.detailedExecutionInfo)) {
    safeTxHash = txDetails.detailedExecutionInfo.safeTxHash
    proposedByDelegate = txDetails.detailedExecutionInfo.proposedByDelegate
    proposer = proposedByDelegate?.value ?? txDetails.detailedExecutionInfo.proposer?.value
  }

  // Check if the proposer is actually a delegate
  const isProposerDelegate = useMemo(() => {
    if (!proposer || !proposersData?.results) {
      return false
    }
    return proposersData.results.some((p) => sameAddress(p.delegate, proposer))
  }, [proposer, proposersData])

  const isTxFromProposer = Boolean(proposedByDelegate) || isProposerDelegate

  const expiredSwap = useIsExpiredSwap(txSummary.txInfo)

  // Module address, name and logoUri
  const moduleAddress = isModuleExecutionInfo(txSummary.executionInfo) ? txSummary.executionInfo.address : undefined
  const moduleAddressInfo = moduleAddress ? txDetails.txData?.addressInfoIndex?.[moduleAddress.value] : undefined

  const { safe } = useSafeInfo()

  const policyGuardTransaction = useMemo(
    () => (txDetails.txData ? toMetaTransactionData(txDetails.txData) : undefined),
    [txDetails.txData],
  )
  const isPolicyGuardTx = useHasPolicyGuardCall(policyGuardTransaction)
  // The rules of a direct guard call replace its raw parameters, which the transaction details still list
  const policyGuardMethod =
    isPolicyGuardTx && !isMultiSendTxInfo(txDetails.txInfo) ? txDetails.txData?.dataDecoded?.method : undefined

  useEffect(() => {
    // If decodedDataRef.current is not null, the decoded data was rendered inside the TxData component
    setIsDecodedDataVisible(!!decodedDataRef.current)
  }, [policyGuardMethod])

  const hasActionsList =
    isMultiSendTxInfo(txDetails.txInfo) ||
    isOrderTxInfo(txDetails.txInfo) ||
    isBridgeOrderTxInfo(txDetails.txInfo) ||
    isLifiSwapTxInfo(txDetails.txInfo)

  const isModuleExecution = isModuleDetailedExecutionInfo(txDetails.detailedExecutionInfo)
  const isSafenetEnabled = useIsSafenetChecksEnabled()
  const safenetInfo =
    isSafenetEnabled && isMultisigDetailedExecutionInfo(txDetails.detailedExecutionInfo)
      ? txDetails.detailedExecutionInfo
      : undefined
  const showAuditLog =
    (isMultisigDetailedExecutionInfo(txDetails.detailedExecutionInfo) && (!isUnsigned || !!proposer)) ||
    isModuleExecution ||
    !!txDetails.executedAt

  return (
    <>
      {/* /Details */}
      <div className={`${css.details} ${isUnsigned ? css.noSigners : ''}`}>
        <div className={css.txNote}>
          <TxNote txDetails={txDetails} />
        </div>

        <div className={css.detailsWrapper}>
          {isQueue && (
            <div className={css.inlineSimulation}>
              <QueuedTxSimulation transaction={txDetails} />
            </div>
          )}

          <div className={css.txData}>
            <ParsingErrorBoundary>
              {policyGuardMethod ? (
                <MethodCall
                  contractAddress={txDetails.txData?.to.value ?? ''}
                  contractName={txDetails.txData?.to.name}
                  contractLogo={txDetails.txData?.to.logoUri}
                  method={policyGuardMethod}
                />
              ) : (
                <TxData
                  txData={txDetails.txData}
                  txInfo={txDetails.txInfo}
                  txDetails={txDetails}
                  trusted={isTrustedTransfer}
                  imitation={isImitationTransaction}
                >
                  <div ref={decodedDataRef}>
                    <DecodedData
                      txData={txDetails.txData}
                      toInfo={isCustomTxInfo(txDetails.txInfo) ? txDetails.txInfo.to : txDetails.txData?.to}
                      isWarningEnabled
                    />
                  </div>
                </TxData>
              )}
            </ParsingErrorBoundary>
          </div>
        </div>

        {/* Module information*/}
        {moduleAddress && !showAuditLog && (
          <div className={css.txModule}>
            <InfoDetails title="Executed via module:">
              <NamedAddressInfo
                address={moduleAddress.value}
                name={moduleAddressInfo?.name || moduleAddress.name}
                customAvatar={moduleAddressInfo?.logoUri || moduleAddress.logoUri}
                shortAddress={false}
                showCopyButton
                hasExplorer
              />
            </InfoDetails>
          </div>
        )}

        <div className={css.txSummary}>
          {isUntrusted && !isPending && <UnsignedWarning />}
          {safenetInfo && (
            <SafenetDetailsCard
              safeTxHash={safenetInfo.safeTxHash}
              chainId={safe.chainId}
              timestampMs={safenetInfo.submittedAt}
              isQueued={isQueue}
              executionInfo={safenetInfo}
            />
          )}
          <ParsingErrorBoundary>
            <Summary
              txDetails={txDetails}
              txData={txDetails.txData}
              txInfo={txDetails.txInfo}
              showMultisend={false}
              showDecodedData={!isDecodedDataVisible}
              showAuditLogFields={!showAuditLog}
            />
          </ParsingErrorBoundary>
        </div>

        {isPolicyGuardTx && (
          <div className={css.policyGuardRules} data-testid="tx-policy-guard-rules">
            <ParsingErrorBoundary>
              <PolicyGuardRules
                transaction={policyGuardTransaction}
                isExecuted={!!txDetails.executedAt}
                defaultExpanded={!!policyGuardMethod}
              />
            </ParsingErrorBoundary>
          </div>
        )}

        {hasActionsList && !isPolicyGuardTx && (
          <div className={css.multiSend}>
            <ParsingErrorBoundary>
              <Multisend txData={txDetails.txData} isExecuted={!!txDetails.executedAt} />
            </ParsingErrorBoundary>
          </div>
        )}
      </div>
      {/* Signers */}
      {(!isUnsigned || proposer) && (
        <div className={css.txSigners}>
          <TxSigners
            txDetails={txDetails}
            txSummary={txSummary}
            isTxFromProposer={isTxFromProposer}
            proposer={proposer}
            isExpired={expiredSwap}
          />

          {isQueue && <HnSecuritySection txDetails={txDetails} safeTxHash={safeTxHash} chainId={safe.chainId} />}

          {isQueue && (
            <div className={css.buttons}>
              {isTxFromProposer ? (
                <>
                  {!expiredSwap &&
                    (awaitingExecution ? (
                      <ExecuteTxButton txSummary={txSummary} />
                    ) : (
                      <SignTxButton txSummary={txSummary} />
                    ))}
                  <RejectTxButton txSummary={txSummary} safeTxHash={safeTxHash} proposer={proposer} />
                </>
              ) : (
                <>
                  {awaitingExecution ? (
                    <ExecuteTxButton txSummary={txSummary} />
                  ) : (
                    <SignTxButton txSummary={txSummary} />
                  )}
                  <RejectTxButton txSummary={txSummary} safeTxHash={safeTxHash} proposer={proposer} />
                </>
              )}
            </div>
          )}
        </div>
      )}
    </>
  )
}

const TxDetails = ({
  txSummary,
  txDetails,
  contrastSurface = false,
}: {
  txSummary: Transaction
  txDetails?: TransactionDetails // optional
  contrastSurface?: boolean
}): ReactElement => {
  const chainId = useChainId()
  const { safe } = useSafeInfo()

  const {
    data: txDetailsData,
    error,
    isLoading: loading,
    refetch,
    isUninitialized,
  } = useTransactionsGetTransactionByIdV1Query(
    { chainId: chainId || '', id: txSummary.id || '' },
    {
      pollingInterval: isOpenSwapOrder(txSummary.txInfo) ? POLLING_INTERVAL : undefined,
      skipPollingIfUnfocused: true,
    },
  )

  useEffect(() => {
    if (!isUninitialized) {
      refetch()
    }
  }, [safe.txQueuedTag, refetch, txDetails, isUninitialized])

  return (
    <Card
      size={contrastSurface ? 'none' : 'default'}
      radius={contrastSurface ? 'none' : 'lg'}
      // eslint-disable-next-line no-restricted-syntax -- contrast variant clears the surface (bg-transparent) so css.containerContrast can paint it; nested-surface token
      className={classNames(css.container, contrastSurface && 'bg-transparent', {
        [css.containerContrast]: contrastSurface,
      })}
    >
      {txDetailsData ? (
        <TxDetailsBlock txSummary={txSummary} txDetails={txDetailsData} />
      ) : loading ? (
        <div className={css.loading}>
          <Spinner className="size-10" />
        </div>
      ) : (
        error && (
          <div className={css.error}>
            <ErrorMessage error={asError(error)}>Couldn&apos;t load the transaction details</ErrorMessage>
          </div>
        )
      )}
    </Card>
  )
}

export default TxDetails
