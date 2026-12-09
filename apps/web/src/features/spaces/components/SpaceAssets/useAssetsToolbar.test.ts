import { faker } from '@faker-js/faker'
import { renderHook } from '@/tests/test-utils'
import { useAssetsToolbar } from './useAssetsToolbar'

jest.mock('@/hooks/useAllAddressBooks', () => ({ useSafeNameResolver: jest.fn() }))
jest.mock('@/hooks/useChains', () => ({ __esModule: true, default: () => ({ configs: [] }) }))

const mockUseSafeNameResolver = jest.requireMock('@/hooks/useAllAddressBooks').useSafeNameResolver as jest.Mock

describe('useAssetsToolbar', () => {
  it('names a chosen Safe in its chip from the Workspace address book of its network', () => {
    const address = faker.finance.ethereumAddress()
    mockUseSafeNameResolver.mockReturnValue((_: string, chainId?: string) => (chainId === '1' ? 'Treasury' : ''))

    const { result } = renderHook(() =>
      useAssetsToolbar([{ address, chainIds: ['1'] }], { safes: [address], chainIds: [] }, jest.fn()),
    )

    expect(result.current.chips.safes).toEqual([{ safeAddress: address, name: 'Treasury' }])
  })
})
