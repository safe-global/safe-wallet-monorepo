import type { Mock } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useSpaceSafes } from '../useSpaceSafes'
import { SPACE_REFRESH_OPTIONS } from '../../../hooks/refreshOptions'
const MOCK_SPACE_UUID = '11111111-1111-1111-1111-111111111111'

const mockUseCurrentSpaceId = vi.fn()
const mockUseSpaceSafesGetV1Query = vi.fn()
const mockUseGetSpaceAddressBook = vi.fn()
const mockUseSpaceSafeOverviews = vi.fn()
let mockIsAuthenticated = true
let mockLocalAddressBook: Record<string, Record<string, string>> = {}

vi.mock('../useCurrentSpaceId', () => ({
  useCurrentSpaceId: () => mockUseCurrentSpaceId(),
}))

vi.mock('../useGetSpaceAddressBook', () => ({
  default: () => mockUseGetSpaceAddressBook(),
}))

vi.mock('../../../hooks/useSpaceSafeOverviews', () => ({
  useSpaceSafeOverviews: () => mockUseSpaceSafeOverviews(),
}))

vi.mock('@/store', () => ({
  useAppSelector: (selector: string) => {
    if (selector === 'isAuthenticated') {
      return mockIsAuthenticated
    }
    if (selector === 'selectOrderByPreference') {
      return { orderBy: 'name' }
    }
    if (selector === 'selectAllAddressBooks') {
      return mockLocalAddressBook
    }
    if (selector === 'selectAllVisitedSafes') {
      return {}
    }
    return undefined
  },
}))

vi.mock('@/store/authSlice', () => ({
  isAuthenticated: 'isAuthenticated',
}))

vi.mock('@/store/orderByPreferenceSlice', () => ({
  selectOrderByPreference: 'selectOrderByPreference',
  getSpaceOrderScope: (id: string) => `space:${id}`,
}))

vi.mock('@/store/addressBookSlice', async () => ({
  ...(await vi.importActual('@/store/addressBookSlice')),
  selectAllAddressBooks: 'selectAllAddressBooks',
}))
vi.mock('@/store/visitedSafesSlice', async () => ({
  ...(await vi.importActual('@/store/visitedSafesSlice')),
  selectAllVisitedSafes: 'selectAllVisitedSafes',
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useSpaceSafesGetV1Query: (...args: unknown[]) => mockUseSpaceSafesGetV1Query(...args),
}))

vi.mock('@/hooks/safes/useAllSafesGrouped', async () => ({
  ...(await vi.importActual('@/hooks/safes/useAllSafesGrouped')),
  _buildSafeItems: vi.fn(() => []),
  _getMultiChainAccounts: vi.fn(() => []),
  _getSingleChainAccounts: vi.fn(() => []),
}))
vi.mock('@/hooks/safes/useSafeOrderComparator', () => ({
  useSafeOrderComparator: () => () => 0,
}))

vi.mock('../../../utils', () => ({
  mapSpaceContactsToAddressBookState: vi.fn(() => ({})),
}))

describe('useSpaceSafes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockIsAuthenticated = true
    mockLocalAddressBook = {}
    mockUseGetSpaceAddressBook.mockReturnValue([])
    mockUseSpaceSafeOverviews.mockReturnValue({ ownedByChain: {}, isOwnershipResolved: true })
    mockUseSpaceSafesGetV1Query.mockReturnValue({
      currentData: undefined,
      isLoading: false,
      isError: false,
      error: undefined,
      refetch: vi.fn(),
    })
  })

  it('skips the query when the user is not authenticated', () => {
    mockIsAuthenticated = false
    mockUseCurrentSpaceId.mockReturnValue(MOCK_SPACE_UUID)

    renderHook(() => useSpaceSafes())

    expect(mockUseSpaceSafesGetV1Query).toHaveBeenCalledWith(expect.anything(), {
      skip: true,
      ...SPACE_REFRESH_OPTIONS,
    })
  })

  it('skips the query when there is no current spaceId', () => {
    mockUseCurrentSpaceId.mockReturnValue(null)

    renderHook(() => useSpaceSafes())

    expect(mockUseSpaceSafesGetV1Query).toHaveBeenCalledWith(expect.anything(), {
      skip: true,
      ...SPACE_REFRESH_OPTIONS,
    })
  })

  it('fires the query when authenticated and spaceId is set', () => {
    mockUseCurrentSpaceId.mockReturnValue(MOCK_SPACE_UUID)

    renderHook(() => useSpaceSafes())

    expect(mockUseSpaceSafesGetV1Query).toHaveBeenCalledWith(
      { spaceId: MOCK_SPACE_UUID },
      { skip: false, ...SPACE_REFRESH_OPTIONS },
    )
  })

  // Regression: address-book-named safes must sort by their displayed name. Without folding the
  // user's address book into the name source, `name` is empty here and "Name" sorting no-ops.
  it('merges the local address book under space contacts when building safe items', async () => {
    mockUseCurrentSpaceId.mockReturnValue(MOCK_SPACE_UUID)
    mockUseSpaceSafesGetV1Query.mockReturnValue({
      currentData: { safes: { '1': ['0xA'] } },
      isLoading: false,
      isError: false,
      error: undefined,
      refetch: vi.fn(),
    })
    mockLocalAddressBook = { '1': { '0xA': 'Local Name' } }
    mockUseGetSpaceAddressBook.mockReturnValue([]) // no space contact for 0xA

    renderHook(() => useSpaceSafes())

    const { _buildSafeItems } = (await import('@/hooks/safes/useAllSafesGrouped')) as unknown as {
      _buildSafeItems: Mock
    }
    expect(_buildSafeItems).toHaveBeenCalledWith(
      { '1': ['0xA'] },
      expect.objectContaining({ '1': { '0xA': 'Local Name' } }),
      expect.anything(),
      expect.anything(),
    )
  })

  // Ownership is derived from the batched overviews and fed into _buildSafeItems as the `allOwned`
  // argument.
  it('feeds the overview-derived ownership map into _buildSafeItems', async () => {
    mockUseCurrentSpaceId.mockReturnValue(MOCK_SPACE_UUID)
    mockUseSpaceSafesGetV1Query.mockReturnValue({
      currentData: { safes: { '1': ['0xA'] } },
      isLoading: false,
      isError: false,
      error: undefined,
      refetch: vi.fn(),
    })
    mockUseSpaceSafeOverviews.mockReturnValue({ ownedByChain: { '1': ['0xA'] }, isOwnershipResolved: true })

    renderHook(() => useSpaceSafes())

    const { _buildSafeItems } = (await import('@/hooks/safes/useAllSafesGrouped')) as unknown as {
      _buildSafeItems: Mock
    }
    expect(_buildSafeItems).toHaveBeenCalledWith(
      { '1': ['0xA'] },
      expect.anything(),
      { '1': ['0xA'] },
      expect.anything(),
    )
  })
})
