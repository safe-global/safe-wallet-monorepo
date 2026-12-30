import { FETCH_STATUS, type NestedTxStatus } from '@safe-global/utils/components/tx/security/tenderly/types'
import type { UseSimulationReturn } from '@safe-global/utils/components/tx/security/tenderly/useSimulation'
import { getSimulationOutcome, type SimulationStatus } from '@safe-global/utils/components/tx/security/tenderly/utils'
import { render, screen } from '@/tests/test-utils'
import { initialState as initialSettingsState } from '@/store/settingsSlice'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { _getSimulationIcon, _getSimulationStatusText, _isSimulationSuccessful, QueuedTxSimulation } from './index'

const mockUseSafeProAccess = vi.fn()
const mockSimulateTransaction = vi.fn()
let mockSimulationRequestStatus: FETCH_STATUS = FETCH_STATUS.NOT_ASKED
vi.mock('@/features/spaces/public/hooks/useSafeProAccess', () => ({
  useSafeProAccess: () => mockUseSafeProAccess(),
}))
vi.mock('@safe-global/utils/components/tx/security/tenderly/utils', async () => ({
  ...(await vi.importActual('@safe-global/utils/components/tx/security/tenderly/utils')),
  isTxSimulationEnabled: () => true,
}))
vi.mock('@/hooks/useChains', () => ({ useCurrentChain: () => ({ chainId: '1', features: ['TX_SIMULATION'] }) }))
vi.mock('@/hooks/useChainId', () => ({ default: () => '1' }))
vi.mock('@/hooks/useIsSafeOwner', () => ({ default: () => true }))
vi.mock('@/hooks/useIsNestedSafeOwner', () => ({ useIsNestedSafeOwner: () => false }))
vi.mock('@/hooks/wallets/useWallet', () => ({
  useSigner: () => ({ address: '0x1111111111111111111111111111111111111111' }),
}))
vi.mock('@/hooks/coreSDK/safeCoreSDK', () => ({ useSafeSDK: () => ({}) }))
vi.mock('@/hooks/useSafeInfo', () => ({
  default: () => ({
    safe: {
      address: { value: '0x1234567890123456789012345678901234567890' },
      owners: [{ value: '0x1111111111111111111111111111111111111111' }],
    },
  }),
}))
vi.mock('@/services/tx/tx-sender/create', async () => ({
  ...(await vi.importActual('@/services/tx/tx-sender/create')),
  createExistingTx: async () => ({
    data: { to: '0x00000000000000000000000000000000000000aa', value: '0', data: '0xa9059cbb', operation: 0 },
  }),
}))
vi.mock('@/components/tx/security/tenderly/useSimulation', () => ({
  useSimulation: () => ({
    simulateTransaction: mockSimulateTransaction,
    simulationData: undefined,
    _simulationRequestStatus: mockSimulationRequestStatus,
    simulationLink: '',
    requestError: undefined,
    resetSimulation: () => {},
  }),
}))

const finishedStatus = (overrides: Partial<SimulationStatus> = {}): SimulationStatus => ({
  isLoading: false,
  isFinished: true,
  isSuccess: false,
  isCallTraceError: false,
  isError: false,
  ...overrides,
})

const idleSimulation: UseSimulationReturn = {
  simulateTransaction: () => {},
  simulationData: undefined,
  _simulationRequestStatus: FETCH_STATUS.NOT_ASKED,
  simulationLink: '',
  requestError: undefined,
  resetSimulation: () => {},
}

const nestedTx = (status: SimulationStatus): NestedTxStatus => ({ simulation: idleSimulation, status })

describe('_isSimulationSuccessful', () => {
  it('does not report a call trace error as successful', () => {
    // The Safe emitted ExecutionFailure even though the outer Tenderly tx succeeded.
    expect(_isSimulationSuccessful(finishedStatus({ isSuccess: true, isCallTraceError: true }))).toBe(false)
  })

  it('reports a clean successful simulation as successful', () => {
    expect(_isSimulationSuccessful(finishedStatus({ isSuccess: true }))).toBe(true)
  })

  it('does not report an unsuccessful simulation as successful', () => {
    expect(_isSimulationSuccessful(finishedStatus())).toBe(false)
  })

  it('does not report a request error as successful', () => {
    expect(_isSimulationSuccessful(finishedStatus({ isSuccess: true, isError: true }))).toBe(false)
  })

  it('agrees with the shared Safe Shield classifier for every permutation', () => {
    const booleans = [false, true]

    for (const isSuccess of booleans) {
      for (const isError of booleans) {
        for (const isCallTraceError of booleans) {
          const status = finishedStatus({ isSuccess, isError, isCallTraceError })
          const { mainIsSuccess } = getSimulationOutcome(status, nestedTx(status), false)

          expect(_isSimulationSuccessful(status)).toBe(mainIsSuccess)
        }
      }
    }
  })
})

describe('queued simulation display', () => {
  it('shows a failed simulation for a call trace error', () => {
    const status = finishedStatus({ isSuccess: true, isCallTraceError: true })
    const isSuccessful = _isSimulationSuccessful(status)

    expect(_getSimulationStatusText(isSuccessful)).toBe('Simulation failed')
    expect(_getSimulationIcon(isSuccessful).color).toBe('var(--color-error-main)')
  })

  it('shows a successful simulation for a clean run', () => {
    const isSuccessful = _isSimulationSuccessful(finishedStatus({ isSuccess: true }))

    expect(_getSimulationStatusText(isSuccessful)).toBe('Simulation successful')
    expect(_getSimulationIcon(isSuccessful).color).toBe('var(--color-success-main)')
  })
})

describe('QueuedTxSimulation gating', () => {
  const transaction = { txId: 'multisig_0x1_0x2' } as TransactionDetails

  const ownTenderlyState = {
    settings: {
      ...initialSettingsState,
      env: {
        ...initialSettingsState.env,
        tenderly: { url: 'https://api.tenderly.co/api/v1/account/me/project/p', accessToken: 'secret' },
      },
    },
  }

  beforeEach(() => {
    mockSimulationRequestStatus = FETCH_STATUS.NOT_ASKED
  })

  it('leads to Tenderly settings instead of simulating without Safe Pro nor an own Tenderly project', async () => {
    mockUseSafeProAccess.mockReturnValue({ hasProFeatures: false, isLoading: false })
    render(<QueuedTxSimulation transaction={transaction} />)

    const link = await screen.findByTestId('queued-tx-simulation-setup')
    expect(link.getAttribute('href')).toContain('/settings/environment-variables')
    expect(link).toHaveTextContent('Set up simulation')
    expect(screen.queryByRole('button', { name: /Simulate/ })).not.toBeInTheDocument()
    expect(mockSimulateTransaction).not.toHaveBeenCalled()
  })

  it('simulates on the own Tenderly project without Safe Pro', async () => {
    mockUseSafeProAccess.mockReturnValue({ hasProFeatures: false, isLoading: false })
    render(<QueuedTxSimulation transaction={transaction} />, { initialReduxState: ownTenderlyState })

    expect(await screen.findByRole('button', { name: /Simulate/ })).toBeInTheDocument()
    expect(screen.queryByTestId('queued-tx-simulation-setup')).not.toBeInTheDocument()
  })

  it('renders nothing while the plan is still loading', () => {
    mockUseSafeProAccess.mockReturnValue({ hasProFeatures: false, isLoading: true })
    const { container } = render(<QueuedTxSimulation transaction={transaction} />)

    expect(screen.queryByTestId('queued-tx-simulation-setup')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Simulate/ })).not.toBeInTheDocument()
    expect(container).toBeEmptyDOMElement()
  })

  it('keeps the in-app simulation button with Safe Pro', async () => {
    mockUseSafeProAccess.mockReturnValue({ hasProFeatures: true, isLoading: false })
    render(<QueuedTxSimulation transaction={transaction} />)

    expect(await screen.findByRole('button', { name: /Simulate/ })).toBeInTheDocument()
    expect(screen.queryByTestId('queued-tx-simulation-setup')).not.toBeInTheDocument()
  })

  it('points to the Tenderly settings when a request to the own Tenderly project fails', async () => {
    mockUseSafeProAccess.mockReturnValue({ hasProFeatures: false, isLoading: false })
    mockSimulationRequestStatus = FETCH_STATUS.ERROR
    render(<QueuedTxSimulation transaction={transaction} />, { initialReduxState: ownTenderlyState })

    expect(
      await screen.findByText('Simulation failed. Check your Tenderly API URL and access token.'),
    ).toBeInTheDocument()
  })

  it('keeps the generic error when the built-in simulation request fails', async () => {
    mockUseSafeProAccess.mockReturnValue({ hasProFeatures: true, isLoading: false })
    mockSimulationRequestStatus = FETCH_STATUS.ERROR
    render(<QueuedTxSimulation transaction={transaction} />)

    expect(await screen.findByText('Error while simulating')).toBeInTheDocument()
  })
})
