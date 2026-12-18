import { useContext } from 'react'
import { TxModalContext } from '@/components/tx-flow'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import CancelAllowlistFlow from '../../CancelAllowlistFlow'
import type { AllowlistRow } from '../../utils/allowlistStatus'
import { getCancelAllowlistRequest } from '../../utils/cancelAllowlistRequest'

/** Opens the cancel of the change the row requests or applies. Unset while the row has none to cancel. */
export const useOpenCancelAllowlist = (
  policy: AllowlistRow,
  requestedConfigurations: PolicyConfiguration[] | undefined,
  onClose: () => void,
): (() => void) | undefined => {
  const { setTxFlow } = useContext(TxModalContext)
  const cancelRequest = getCancelAllowlistRequest(policy, requestedConfigurations)
  const { enforcement, safe } = policy

  if (!cancelRequest || enforcement.via !== 'guard') {
    return undefined
  }

  // A signed or proposed cancel has no row of its own yet, so the panel closes rather than offer it again.
  return () =>
    setTxFlow(
      <CancelAllowlistFlow
        chainId={safe.chainId}
        safeAddress={safe.address}
        guardAddress={enforcement.guardAddress}
        {...cancelRequest}
        onSubmit={onClose}
      />,
    )
}
