import { useContext, useEffect } from 'react'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { GUARD_NOT_SUPPORTED_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { isPolicyGuardOnChain } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { createInvalidateRootTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { useHasFeature } from '@/hooks/useChains'
import { createMultiSendCallOnlyTx, createTx } from '@/services/tx/tx-sender/create'

/**
 * Sets the cancel of a requested change: one `invalidateRoot` for one root, else a batch of one per root, in the order
 * given. A `nonce` pins the cancel to the queued apply it replaces.
 */
export const useBuildCancelAllowlistTransaction = (guardAddress: string, roots: string[], nonce?: number): void => {
  const { setSafeTx, setSafeTxError, setNonce } = useContext(SafeTxContext)
  const scope = useSafeScope()
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const sdk = scope?.sdk
  const chainId = scope?.chainId
  // Keyed by value so an equal but re-created array does not rebuild the transaction.
  const rootsKey = roots.join(',')

  useEffect(() => {
    if (nonce !== undefined) setNonce(nonce)
  }, [nonce, setNonce])

  useEffect(() => {
    setSafeTx(undefined)
    setSafeTxError(undefined)
    if (!isAllowlistEnabled || !chainId || !rootsKey) return
    // CGW supplies the guard address, so never ask a signer to call one that isn't ours
    if (!isPolicyGuardOnChain(chainId, guardAddress)) {
      setSafeTxError(new Error(GUARD_NOT_SUPPORTED_ERROR))
      return
    }
    if (!sdk) return

    const [first, ...rest] = rootsKey.split(',').map((root) => createInvalidateRootTx(guardAddress, root))
    let isStale = false
    const build = rest.length === 0 ? createTx(first, nonce, scope) : createMultiSendCallOnlyTx([first, ...rest], scope)
    build
      .then((tx) => {
        if (!isStale) setSafeTx(tx)
      })
      .catch((e) => {
        if (!isStale) setSafeTxError(asError(e))
      })
    return () => {
      isStale = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `scope` is a new object on every Safe poll
  }, [chainId, guardAddress, rootsKey, nonce, sdk, isAllowlistEnabled, setSafeTx, setSafeTxError])
}
