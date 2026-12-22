import { useMemo } from 'react'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { getSimulationStatus, isTxSimulationEnabled } from '@safe-global/utils/components/tx/security/tenderly/utils'
import useAsync from '@safe-global/utils/hooks/useAsync'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { TxSenderScope } from '@safe-global/views/components/tx-flow/safe-scope/types'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { useSimulation } from '@/components/tx/security/tenderly/useSimulation'
import { useSafeProAccess } from '@/features/spaces/public/hooks/useSafeProAccess'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { useCurrentChain } from '@/hooks/useChains'
import useChainId from '@/hooks/useChainId'
import { useIsNestedSafeOwner } from '@/hooks/useIsNestedSafeOwner'
import useIsSafeOwner from '@/hooks/useIsSafeOwner'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useSigner } from '@/hooks/wallets/useWallet'
import { createExistingTx } from '@/services/tx/tx-sender/create'
import { useAppSelector } from '@/store'
import { selectHasOwnTenderly } from '@/store/settingsSlice'
import type { CheckState } from '../utils/security'

export type DrawerSimulationState =
  | { kind: 'unavailable'; reason: string }
  | { kind: 'loading' }
  | { kind: 'setup' }
  | { kind: 'ready'; onSimulate?: () => void }
  | { kind: 'running' }
  | { kind: 'done'; success: boolean; link: string }
  | { kind: 'error'; ownTenderly: boolean }

const CHECK_STATES: Record<DrawerSimulationState['kind'], CheckState> = {
  unavailable: 'notRun',
  loading: 'notRun',
  setup: 'notRun',
  ready: 'notRun',
  running: 'checking',
  done: 'passed',
  error: 'notRun',
}

/** How the simulation counts toward the Security verdict: one that can't run here counts as not run */
export const getSimulationCheck = (state: DrawerSimulationState): CheckState =>
  state.kind === 'done' && !state.success ? 'issue' : CHECK_STATES[state.kind]

type Simulation = ReturnType<typeof useSimulation>

const getUnavailableReason = (gate: {
  chain: ReturnType<typeof useCurrentChain>
  hasSigner: boolean
  isOwner: boolean
  isNestedOwner: ReturnType<typeof useIsNestedSafeOwner>
}): string | undefined => {
  if (!gate.chain || !isTxSimulationEnabled(gate.chain)) {
    return 'Not supported on this network'
  }
  if (!gate.hasSigner) {
    return 'Connect a signer wallet'
  }
  if (!gate.isOwner && !gate.isNestedOwner) {
    return 'Only signers can simulate'
  }
  return undefined
}

const getRunState = (args: {
  simulation: Simulation
  hasProFeatures: boolean
  hasOwnTenderly: boolean
  onSimulate?: () => void
}): DrawerSimulationState => {
  const { simulation, hasProFeatures, hasOwnTenderly, onSimulate } = args
  if (!hasProFeatures && !hasOwnTenderly) {
    return { kind: 'setup' }
  }

  const status = getSimulationStatus(simulation)
  if (status.isLoading) {
    return { kind: 'running' }
  }
  if (status.isError) {
    return { kind: 'error', ownTenderly: hasOwnTenderly }
  }
  if (status.isFinished) {
    return {
      kind: 'done',
      success: status.isSuccess && !status.isCallTraceError,
      link: simulation.simulationLink,
    }
  }
  return { kind: 'ready', onSimulate }
}

// Without it, building the transaction inside a SafeScope throws and the simulation can never run
const useTxSenderScope = (chainId: string, sdk: ReturnType<typeof useSafeSDK>): TxSenderScope | undefined => {
  const scope = useSafeScope()
  const scopeSafeAddress = scope?.safeAddress
  const web3ReadOnly = scope?.web3ReadOnly
  return useMemo<TxSenderScope | undefined>(
    () => (scopeSafeAddress ? { chainId, safeAddress: scopeSafeAddress, sdk, web3ReadOnly } : undefined),
    [chainId, scopeSafeAddress, sdk, web3ReadOnly],
  )
}

/**
 * Mirrors QueuedTxSimulation's gating, with the reason it can't run instead of nothing. Call inside the transaction's
 * SafeScope. To be extracted into a hook shared with QueuedTxSimulation (ticket TBD).
 */
export const useDrawerSimulation = (details?: TransactionDetails): DrawerSimulationState => {
  const chain = useCurrentChain()
  const chainId = useChainId()
  const { safe } = useSafeInfo()
  const isOwner = useIsSafeOwner()
  const isNestedOwner = useIsNestedSafeOwner()
  const signer = useSigner()
  const sdk = useSafeSDK()
  const simulation = useSimulation()
  const { hasProFeatures, isLoading: isProAccessLoading } = useSafeProAccess()
  const hasOwnTenderly = useAppSelector(selectHasOwnTenderly)
  const txSenderScope = useTxSenderScope(chainId, sdk)

  const [safeTx, safeTxError] = useAsync(
    () => (sdk && details ? createExistingTx(chainId, details.txId, details, txSenderScope) : undefined),
    [chainId, details, sdk, txSenderScope],
  )
  const executionOwner = useMemo(
    () =>
      safe.owners.some((owner) => sameAddress(owner.value, signer?.address)) ? signer?.address : safe.owners[0]?.value,
    [safe.owners, signer?.address],
  )

  const unavailableReason = getUnavailableReason({ chain, hasSigner: !!signer, isOwner, isNestedOwner })
  if (unavailableReason) {
    return { kind: 'unavailable', reason: unavailableReason }
  }
  if (safeTxError) {
    return { kind: 'error', ownTenderly: hasOwnTenderly }
  }
  if (!details || !executionOwner || isProAccessLoading) {
    return { kind: 'loading' }
  }

  return getRunState({
    simulation,
    hasProFeatures,
    hasOwnTenderly,
    onSimulate: safeTx
      ? () => simulation.simulateTransaction({ executionOwner, transactions: safeTx, safe })
      : undefined,
  })
}
