import { useContext, useEffect } from 'react'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { asError } from '@safe-global/utils/services/exceptions/utils'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { GUARD_NOT_SUPPORTED_ERROR } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { isPolicyGuardOnChain } from '@safe-global/utils/services/policy-guard/policyGuardDeployments'
import { AllowlistError } from '@/features/policy-guard/public/services/AllowlistError'
import { createInvalidateRootTx } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { useHasFeature } from '@/hooks/useChains'
import { createTx } from '@/services/tx/tx-sender/create'

/** Sets the cancel of a requested change: one `invalidateRoot` of its root. A `nonce` pins it to the queued apply it replaces. */
export const useBuildCancelAllowlistTransaction = (guardAddress: string, root: string, nonce?: number): void => {
  const { setSafeTx, setSafeTxError, setNonce } = useContext(SafeTxContext)
  const scope = useSafeScope()
  const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true
  const sdk = scope?.sdk
  const chainId = scope?.chainId

  useEffect(() => {
    if (nonce !== undefined) {
      setNonce(nonce)
    }
  }, [nonce, setNonce])

  useEffect(() => {
    setSafeTx(undefined)
    setSafeTxError(undefined)
    if (!isAllowlistEnabled || !chainId || !root) {
      return
    }
    // CGW supplies the guard address, so never ask a signer to call one that isn't ours
    if (!isPolicyGuardOnChain(chainId, guardAddress)) {
      setSafeTxError(new AllowlistError(GUARD_NOT_SUPPORTED_ERROR))
      return
    }
    if (!sdk) {
      return
    }

    let isStale = false
    // Encoding a root that is no bytes32 throws, so it runs inside the chain to reach the catch
    Promise.resolve()
      .then(() => createTx(createInvalidateRootTx(guardAddress, root), nonce, scope))
      .then((tx) => {
        if (!isStale) {
          setSafeTx(tx)
        }
      })
      .catch((e) => {
        if (!isStale) {
          setSafeTxError(asError(e))
        }
      })
    return () => {
      isStale = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `scope` is a new object on every Safe poll
  }, [chainId, guardAddress, root, nonce, sdk, isAllowlistEnabled, setSafeTx, setSafeTxError])
}
