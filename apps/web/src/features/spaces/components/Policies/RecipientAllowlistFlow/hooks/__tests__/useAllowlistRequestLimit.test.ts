import { faker } from '@faker-js/faker'
import { renderHook } from '@/tests/test-utils'
import { useSpacePoliciesGetConfigurationRequestsUsageV1Query } from '@/store/api/gateway/spacePolicies'
import { useCurrentSpaceId } from '../../../../../public/hooks/useCurrentSpaceId'
import { useAllowlistRequestLimit } from '../useAllowlistRequestLimit'

jest.mock('@/store/api/gateway/spacePolicies', () => ({
  useSpacePoliciesGetConfigurationRequestsUsageV1Query: jest.fn(),
}))
jest.mock('../../../../../public/hooks/useCurrentSpaceId', () => ({ useCurrentSpaceId: jest.fn() }))

const LIMIT = faker.number.int({ min: 2, max: 10_000 })

const mockUsage = (result: { currentData?: { stored: number; limit: number }; isError?: boolean }) =>
  jest.mocked(useSpacePoliciesGetConfigurationRequestsUsageV1Query).mockReturnValue(result as never)

describe('useAllowlistRequestLimit', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(useCurrentSpaceId).mockReturnValue(faker.string.uuid())
  })

  it('should, below the limit, let the Workspace store another request', () => {
    mockUsage({ currentData: { stored: LIMIT - 1, limit: LIMIT } })

    expect(renderHook(() => useAllowlistRequestLimit()).result.current).toEqual({ status: 'available' })
  })

  it.each([
    ['at', LIMIT],
    ['over', LIMIT + 1],
  ])('should, %s the limit, report it reached with the limit CGW sets', (_, stored) => {
    mockUsage({ currentData: { stored, limit: LIMIT } })

    expect(renderHook(() => useAllowlistRequestLimit()).result.current).toEqual({ status: 'reached', limit: LIMIT })
  })

  it('should, while the usage loads, not let the Workspace store a request yet', () => {
    mockUsage({})

    expect(renderHook(() => useAllowlistRequestLimit()).result.current).toEqual({ status: 'loading' })
  })

  it('should, when the usage cannot be read, report an error', () => {
    mockUsage({ isError: true })

    expect(renderHook(() => useAllowlistRequestLimit()).result.current).toEqual({ status: 'error' })
  })

  it('should, outside a Workspace, report an error without asking CGW', () => {
    jest.mocked(useCurrentSpaceId).mockReturnValue(null)
    mockUsage({})

    expect(renderHook(() => useAllowlistRequestLimit()).result.current).toEqual({ status: 'error' })
    expect(useSpacePoliciesGetConfigurationRequestsUsageV1Query).toHaveBeenCalledWith(
      { spaceId: '' },
      expect.objectContaining({ skip: true }),
    )
  })
})
