import { faker } from '@faker-js/faker'
import { renderHook } from '@/tests/test-utils'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import useSpendingLimitTokenOptions from '@/hooks/useSpendingLimitTokenOptions'
import type { TokenOption } from '@/utils/tokenOptions'
import { useAllowlistAddressInfo } from '../useAllowlistAddressInfo'

const mockResolveName = jest.fn()

jest.mock('@/hooks/useSpendingLimitTokenOptions')
jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
  useSafeScope: jest.fn(),
}))
jest.mock('@/hooks/useAllAddressBooks', () => ({
  useSafeNameResolver: () => mockResolveName,
}))

const mockOptions = useSpendingLimitTokenOptions as jest.MockedFunction<typeof useSpendingLimitTokenOptions>

const CHAIN_ID = '11155111'

const tokenOption = (overrides: Partial<TokenOption> = {}): TokenOption => ({
  address: faker.finance.ethereumAddress(),
  symbol: 'USDC',
  name: 'USD Coin',
  decimals: 6,
  logoUri: 'https://example.com/usdc.png',
  group: 'held',
  ...overrides,
})

const withOptions = (options: TokenOption[]) => {
  mockOptions.mockReturnValue({
    options,
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
    isPopularLoading: false,
    isPopularError: false,
    refetchPopular: jest.fn(),
    identityKey: `${CHAIN_ID}:0x1`,
  })
}

describe('useAllowlistAddressInfo', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(useSafeScope as jest.Mock).mockReturnValue({ chainId: CHAIN_ID })
    mockResolveName.mockReturnValue('')
    withOptions([])
  })

  it('should, when the address is a token option in another case, return the token symbol and logo', () => {
    const token = tokenOption()
    withOptions([token])

    const { result } = renderHook(() => useAllowlistAddressInfo())

    expect(result.current(token.address.toLowerCase())).toEqual({ name: 'USDC', logoUri: token.logoUri })
  })

  it('should, when the token option has no symbol, return the token name', () => {
    const token = tokenOption({ symbol: '' })
    withOptions([token])

    const { result } = renderHook(() => useAllowlistAddressInfo())

    expect(result.current(token.address).name).toBe('USD Coin')
  })

  it('should, when the address is named and not a token, return the given name', () => {
    const address = faker.finance.ethereumAddress()
    mockResolveName.mockReturnValue('Address book name')

    const { result } = renderHook(() => useAllowlistAddressInfo([{ address, name: 'Treasury' }]))

    expect(result.current(address)).toEqual({ name: 'Treasury' })
  })

  it("should, when the named entry has no name, return the address book name on the Safe's chain", () => {
    const address = faker.finance.ethereumAddress()
    mockResolveName.mockReturnValue('Address book name')

    const { result } = renderHook(() => useAllowlistAddressInfo([{ address }]))

    expect(result.current(address)).toEqual({ name: 'Address book name' })
    expect(mockResolveName).toHaveBeenCalledWith(address, CHAIN_ID)
  })

  it('should, when neither the tokens nor the address book know the address, return no name', () => {
    const { result } = renderHook(() => useAllowlistAddressInfo())

    expect(result.current(faker.finance.ethereumAddress())).toEqual({ name: undefined })
  })
})
