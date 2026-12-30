import type { TypedData } from '@safe-global/store/gateway/AUTO_GENERATED/messages'
import { useState, useEffect, useCallback } from 'react'
import type { ReactNode, ReactElement } from 'react'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTransaction } from '@safe-global/types-kit'
import { createTx } from '@/services/tx/tx-sender/create'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { useSafeSDK, useSafeSDKInitError } from '@/hooks/coreSDK/safeCoreSDK'
import { useRecommendedNonce, useSafeTxGas } from '@/components/tx/shared/hooks'
import { Errors, logError } from '@/services/exceptions'
import { UserFacingError } from '@/services/exceptions/UserFacingError'
import { getTxOrigin } from '@/utils/transactions'
import { isPaidFromSafe } from '@safe-global/utils/utils/isPaidFromSafe'

export type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'

const SafeTxProvider = ({ children, txId }: { children: ReactNode; txId?: string }): ReactElement => {
  const scope = useSafeScope()
  const safeSDK = useSafeSDK()
  const sdkInitError = useSafeSDKInitError()
  const [safeTx, setSafeTx] = useState<SafeTransaction>()
  const [safeMessage, setSafeMessage] = useState<TypedData>()
  const [safeMessageHash, setSafeMessageHash] = useState<`0x${string}`>()
  const [safeTxError, setSafeTxErrorState] = useState<Error>()
  const [nonce, setNonce] = useState<number>()
  const [nonceNeeded, setNonceNeeded] = useState<boolean>(true)
  const [safeTxGas, setSafeTxGas] = useState<string>()
  const [txOrigin, setTxOrigin] = useState<string | undefined>(() =>
    typeof window !== 'undefined' ? getTxOrigin({ url: window.location.origin, name: '' }) : undefined,
  )
  const [feeGasToken, setFeeGasToken] = useState<string>()

  // Every flow routes a failed tx build here, so this is the one place it is reported.
  const setSafeTxError = useCallback((error: Error | undefined) => {
    if (error && !(error instanceof UserFacingError)) {
      logError(Errors._103, error)
    }
    setSafeTxErrorState(error)
  }, [])

  // Flows never build without an SDK, so show why instead of loading forever
  const sdkUnavailableError = !scope && !safeSDK ? sdkInitError : undefined

  const isSigned = Boolean(safeTx && safeTx.signatures.size > 0)

  // Recommended nonce and safeTxGas
  const recommendedNonce = useRecommendedNonce()
  const recommendedSafeTxGas = useSafeTxGas(safeTx)

  // A queued proposal has a fixed hash even before the first owner signs it.
  const canEdit = !txId && !isSigned && !(safeTx && isPaidFromSafe(safeTx.data))
  const isReadOnly = !canEdit

  // Priority to external nonce, then to the recommended one
  const finalNonce = canEdit ? (nonce ?? recommendedNonce ?? safeTx?.data.nonce) : safeTx?.data.nonce
  const finalSafeTxGas = canEdit
    ? (safeTxGas ?? recommendedSafeTxGas ?? safeTx?.data.safeTxGas)
    : safeTx?.data.safeTxGas

  // Update the tx when the nonce or safeTxGas change
  useEffect(() => {
    if (!canEdit) {
      return
    }
    if (!safeTx?.data) {
      return
    }
    if (safeTx.data.nonce === finalNonce && safeTx.data.safeTxGas === finalSafeTxGas) {
      return
    }
    // An SDK is dropped while it is recreated; building without it fails.
    if (scope ? !scope.sdk : !safeSDK) {
      return
    }

    setSafeTxError(undefined)

    // A flow that replaced or dropped the transaction meanwhile must not get the old one back
    let isStale = false
    createTx({ ...safeTx.data, safeTxGas: String(finalSafeTxGas) }, finalNonce, scope)
      .then((tx) => {
        if (!isStale) {
          setSafeTx(tx)
        }
      })
      .catch((error) => {
        if (!isStale) {
          setSafeTxError(error)
        }
      })
    return () => {
      isStale = true
    }
  }, [canEdit, finalNonce, finalSafeTxGas, safeTx?.data, scope, safeSDK, setSafeTxError])

  return (
    <SafeTxContext.Provider
      value={{
        safeTx,
        safeTxError: safeTxError ?? sdkUnavailableError,
        setSafeTx,
        setSafeTxError,
        safeMessage,
        setSafeMessage,
        safeMessageHash,
        setSafeMessageHash,
        nonce: finalNonce,
        setNonce,
        nonceNeeded,
        setNonceNeeded,
        safeTxGas: finalSafeTxGas,
        setSafeTxGas,
        recommendedNonce,
        txOrigin,
        setTxOrigin,
        isReadOnly,
        feeGasToken,
        setFeeGasToken,
      }}
    >
      {children}
    </SafeTxContext.Provider>
  )
}

export default SafeTxProvider
