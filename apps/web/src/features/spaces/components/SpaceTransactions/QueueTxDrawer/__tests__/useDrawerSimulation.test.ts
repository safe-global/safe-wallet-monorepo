import { faker } from '@faker-js/faker'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { FETCH_STATUS } from '@safe-global/utils/components/tx/security/tenderly/types'
import { transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { renderHook } from '@/tests/test-utils'
import { useDrawerSimulation } from '../hooks/useDrawerSimulation'

const mockChain = { current: undefined as Chain | undefined }
const mockOwner = { safe: true, nested: false as boolean | null }
const mockSigner = { current: null as { address: string } | null }
const mockSimulation = {
  simulateTransaction: jest.fn(),
  simulationLink: 'https://tenderly.co/sim',
  simulationData: undefined as unknown,
  _simulationRequestStatus: FETCH_STATUS.NOT_ASKED as FETCH_STATUS,
}
const mockOwnerAddress = faker.finance.ethereumAddress()
const mockPro = { hasProFeatures: true, isLoading: false }

jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: [] }),
  useCurrentChain: () => mockChain.current,
}))
jest.mock('@/hooks/useIsSafeOwner', () => ({ __esModule: true, default: () => mockOwner.safe }))
jest.mock('@/hooks/useIsNestedSafeOwner', () => ({ useIsNestedSafeOwner: () => mockOwner.nested }))
jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: () => null,
  useSigner: () => mockSigner.current,
}))
jest.mock('@/hooks/useSafeInfo', () => ({
  __esModule: true,
  default: () => ({ safe: { owners: [{ value: mockOwnerAddress }] } }),
}))
jest.mock('@/hooks/useChainId', () => ({ __esModule: true, default: () => '1' }))
jest.mock('@/hooks/coreSDK/safeCoreSDK', () => ({ useSafeSDK: () => undefined }))
jest.mock('@/components/tx/security/tenderly/useSimulation', () => ({ useSimulation: () => mockSimulation }))
jest.mock('@/features/spaces/public/hooks/useSafeProAccess', () => ({ useSafeProAccess: () => mockPro }))
jest.mock('@safe-global/utils/components/tx/security/tenderly/utils', () => ({
  ...jest.requireActual('@safe-global/utils/components/tx/security/tenderly/utils'),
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
})
