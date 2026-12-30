import { renderHook, act, waitFor } from '@testing-library/react-native'
import { Provider } from 'react-redux'
import type React from 'react'
import { RelaySimulationError } from '@safe-global/utils/services/relayErrors'

const mockExecuteRelayTx = jest.fn()
const mockRelayMutation = jest.fn()
const mockReportExecutionFailure = jest.fn()

jest.mock('@/src/services/tx-execution/reportExecutionFailure', () => ({
  reportExecutionFailure: (...args: unknown[]) => mockReportExecutionFailure(...args),
}))

jest.mock('@/src/services/tx-execution/relayExecutor', () => ({
  executeRelayTx: (...args: unknown[]) => mockExecuteRelayTx(...args),
}))
jest.mock('@/src/services/tx-execution/privateKeyExecutor', () => ({ executePrivateKeyTx: jest.fn() }))
jest.mock('@/src/services/tx-execution/ledgerExecutor', () => ({ executeLedgerTx: jest.fn() }))
jest.mock('@/src/services/tx-execution/walletConnectExecutor', () => ({ executeWalletConnectTx: jest.fn() }))

jest.mock('@safe-global/store/gateway/AUTO_GENERATED/relay', () => ({
  useRelayRelayV1Mutation: () => [() => ({ unwrap: () => mockRelayMutation() })],
}))

// The real store's pendingTxs middleware starts a RelayTxWatcher that polls the CGW relay status
// endpoint over the network. Mock it so the watcher never makes real requests; watchTaskId returns a
// promise that never settles, keeping the tx in PROCESSING like a real relay still in flight.
jest.mock('@safe-global/utils/services/RelayTxWatcher', () => ({
  TIMEOUT_ERROR_CODE: 'TIMEOUT',
  RelayTxWatcher: {
    getInstance: () => ({
      watchTaskId: jest.fn(
        () =>
          new Promise(() => {
            // Never resolves, keeps tx in PROCESSING
          }),
      ),
      stopWatchingTaskId: jest.fn(),
    }),
  },
}))

jest.mock('@/src/hooks/useSafeInfo', () => ({
  __esModule: true,
  default: () => ({ safe: { address: { value: '0xSafe' }, chainId: '137' } }),
}))

jest.mock('@/src/store/hooks/activeSafe', () => ({
  useDefinedActiveSafe: () => ({ address: '0xSafe', chainId: '137' }),
}))

jest.mock('@/src/store/chains', () => ({
  selectChainById: jest.fn(),
}))

// useAppSelector(selectChainById) → return a minimal chain
jest.mock('@/src/store/hooks', () => {
  const actual = jest.requireActual('@/src/store/hooks')
  return {
    ...actual,
    useAppSelector: () => ({ chainId: '137' }),
  }
})

import { makeStore } from '@/src/store'
import { useTransactionExecution, ExecutionStatus } from './useTransactionExecution'
import { ExecutionMethod } from '@/src/features/HowToExecuteSheet/types'

describe('useTransactionExecution', () => {
  let store: ReturnType<typeof makeStore>

  const renderExecution = () =>
    renderHook(
      () =>
        useTransactionExecution({
          txId: 'tx123',
          signerAddress: '0xSigner',
          feeParams: null,
          executionMethod: ExecutionMethod.WITH_RELAY,
        }),
      { wrapper: ({ children }: { children: React.ReactNode }) => <Provider store={store}>{children}</Provider> },
    )

  beforeEach(() => {
    jest.clearAllMocks()
    store = makeStore()
    mockExecuteRelayTx.mockResolvedValue({
      type: ExecutionMethod.WITH_RELAY,
      txId: 'tx123',
      taskId: 'task456',
      chainId: '137',
      safeAddress: '0xSafe',
    })
  })

  it('executes a relay tx and transitions to PROCESSING', async () => {
    const { result } = renderExecution()

    await act(async () => {
      await result.current.execute()
    })

    expect(mockExecuteRelayTx).toHaveBeenCalledWith(expect.objectContaining({ acceptUnverifiedSimulation: undefined }))
    await waitFor(() => expect(result.current.status).toBe(ExecutionStatus.PROCESSING))
  })

  it('rethrows a RelaySimulationError so the flow can branch on it, and goes to ERROR status', async () => {
    const simulationError = new RelaySimulationError('SIMULATION_FAILED', 'Insufficient gas-token balance')
    mockExecuteRelayTx.mockRejectedValue(simulationError)

    const { result } = renderExecution()

    await act(async () => {
      await expect(result.current.execute()).rejects.toBe(simulationError)
    })

    expect(result.current.status).toBe(ExecutionStatus.ERROR)
  })

  it('forwards acceptUnverifiedSimulation = true when execute is retried with the accepted risk', async () => {
    const { result } = renderExecution()

    await act(async () => {
      await result.current.execute(true)
    })

    expect(mockExecuteRelayTx).toHaveBeenCalledWith(expect.objectContaining({ acceptUnverifiedSimulation: true }))
  })

  it('reports an execution failure with the execution method and chain', async () => {
    const failure = new Error('method not supported: eth_sendRawTransaction')
    mockExecuteRelayTx.mockRejectedValue(failure)

    const { result } = renderExecution()

    await act(async () => {
      await expect(result.current.execute()).rejects.toBe(failure)
    })

    expect(mockReportExecutionFailure).toHaveBeenCalledWith(failure, ExecutionMethod.WITH_RELAY, '137')
    expect(result.current.status).toBe(ExecutionStatus.ERROR)
  })

  it('does not report a successful execution', async () => {
    const { result } = renderExecution()

    await act(async () => {
      await result.current.execute()
    })

    expect(mockReportExecutionFailure).not.toHaveBeenCalled()
  })
})
