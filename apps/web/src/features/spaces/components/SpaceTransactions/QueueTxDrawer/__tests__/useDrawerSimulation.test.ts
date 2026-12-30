import { createElement, type ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { FETCH_STATUS } from '@safe-global/utils/components/tx/security/tenderly/types'
import { transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { renderHook, waitFor } from '@/tests/test-utils'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import type { SafeScopeContextValue } from '@safe-global/views/components/tx-flow/safe-scope/types'
import { createExistingTx } from '@/services/tx/tx-sender/create'
import { useDrawerSimulation } from '../hooks/useDrawerSimulation'

const mockChain = { current: undefined as Chain | undefined }
const mockOwner = { safe: true, nested: false as boolean | null }
const mockSigner = { current: null as { address: string } | null }
const mockSimulation = {
  simulateTransaction: vi.fn(),
  simulationLink: 'https://tenderly.co/sim',
  simulationData: undefined as unknown,
  _simulationRequestStatus: FETCH_STATUS.NOT_ASKED as FETCH_STATUS,
}
const mockOwnerAddress = faker.finance.ethereumAddress()
const mockPro = { hasProFeatures: true, isLoading: false }
const mockSdk = { current: undefined as object | undefined }

vi.mock('@/hooks/useChains', () => ({
  default: () => ({ configs: [] }),
  useCurrentChain: () => mockChain.current,
}))
vi.mock('@/hooks/useIsSafeOwner', () => ({ default: () => mockOwner.safe }))
vi.mock('@/hooks/useIsNestedSafeOwner', () => ({ useIsNestedSafeOwner: () => mockOwner.nested }))
vi.mock('@/hooks/wallets/useWallet', () => ({
  default: () => null,
  useSigner: () => mockSigner.current,
}))
vi.mock('@/hooks/useSafeInfo', () => ({
  default: () => ({ safe: { owners: [{ value: mockOwnerAddress }] } }),
}))
vi.mock('@/hooks/useChainId', () => ({ default: () => '1' }))
vi.mock('@/hooks/coreSDK/safeCoreSDK', () => ({ useSafeSDK: () => mockSdk.current }))
vi.mock('@/services/tx/tx-sender/create', () => ({ createExistingTx: vi.fn() }))
vi.mock('@/components/tx/security/tenderly/useSimulation', () => ({ useSimulation: () => mockSimulation }))
vi.mock('@/features/spaces/public/hooks/useSafeProAccess', () => ({ useSafeProAccess: () => mockPro }))
vi.mock('@safe-global/utils/components/tx/security/tenderly/utils', async () => ({
  ...(await vi.importActual('@safe-global/utils/components/tx/security/tenderly/utils')),
  isTxSimulationEnabled: (chain?: Chain) => !!chain,
}))

const details = transactionDetailsBuilder().build()
const simulate = () => renderHook(() => useDrawerSimulation(details)).result.current

describe('useDrawerSimulation', () => {
  beforeEach(() => {
    mockChain.current = { chainId: '1' } as Chain
    mockOwner.safe = true
    mockOwner.nested = false
    mockSigner.current = { address: faker.finance.ethereumAddress() }
    mockSimulation._simulationRequestStatus = FETCH_STATUS.NOT_ASKED
    mockPro.hasProFeatures = true
    mockSdk.current = undefined
  })

  it('says the network does not support it', () => {
    mockChain.current = undefined

    expect(simulate()).toEqual({ kind: 'unavailable', reason: 'Not supported on this network' })
  })

  it('asks for a signer wallet when none is connected', () => {
    mockSigner.current = null

    expect(simulate()).toEqual({ kind: 'unavailable', reason: 'Connect a signer wallet' })
  })

  it('says only signers can simulate', () => {
    mockOwner.safe = false

    expect(simulate()).toEqual({ kind: 'unavailable', reason: 'Only signers can simulate' })
  })

  it('lets an owner through a nested Safe simulate', () => {
    mockOwner.safe = false
    mockOwner.nested = true

    expect(simulate().kind).not.toBe('unavailable')
  })

  it('leads to the setup without Safe Pro or an own Tenderly project', () => {
    mockPro.hasProFeatures = false

    expect(simulate()).toEqual({ kind: 'setup' })
  })

  it('is running while the simulation loads', () => {
    mockSimulation._simulationRequestStatus = FETCH_STATUS.LOADING

    expect(simulate()).toEqual({ kind: 'running' })
  })

  it("builds the transaction on the drawer's Safe, so it can be simulated", async () => {
    const safeTx = { data: {} }
    vi.mocked(createExistingTx).mockResolvedValue(safeTx as never)
    mockSdk.current = {}
    const web3ReadOnly = {}
    const safeAddress = faker.finance.ethereumAddress()
    const scope = { scope: { chainId: '1', safeAddress, web3ReadOnly } } as unknown as SafeScopeContextValue
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(SafeScopeContext.Provider, { value: scope }, children)

    const { result } = renderHook(() => useDrawerSimulation(details), { wrapper })

    await waitFor(() => expect(result.current).toEqual({ kind: 'ready', onSimulate: expect.any(Function) }))
    expect(createExistingTx).toHaveBeenCalledWith('1', details.txId, details, {
      chainId: '1',
      safeAddress,
      sdk: mockSdk.current,
      web3ReadOnly,
    })
  })
})
