import { renderHook, act } from '@testing-library/react'
import { navigateTo } from '@/utils/navigation'
import { useBillingPortal } from '../useBillingPortal'

const mockTrigger = vi.fn()
const mockBillingSpaceId = vi.fn<(...args: []) => string | null>()

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/billing', async () => ({
  ...(await vi.importActual('@safe-global/store/gateway/AUTO_GENERATED/billing')),
  useLazyBillingGetSessionUrlV1Query: () => [mockTrigger, { isFetching: false, isError: false }],
}))
vi.mock('@/utils/navigation')
vi.mock('../useBillingSpaceId', () => ({ useBillingSpaceId: () => mockBillingSpaceId() }))

const SPACE_ID = '11111111-1111-1111-1111-111111111111'

describe('useBillingPortal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('requests the portal URL with the Plans return URL and redirects to it', async () => {
    mockBillingSpaceId.mockReturnValue(SPACE_ID)
    mockTrigger.mockResolvedValue({ data: { url: 'https://billing.stripe.com/p_1' } })
    const { result } = renderHook(() => useBillingPortal(SPACE_ID))

    await act(() => result.current.openPortal())

    expect(mockTrigger).toHaveBeenCalledWith({
      spaceId: SPACE_ID,
      returnUrl: expect.stringContaining(`/spaces/plans?spaceId=${SPACE_ID}`),
    })
    expect(navigateTo).toHaveBeenCalledWith('https://billing.stripe.com/p_1')
  })

  it('does nothing while the billing queries are gated', async () => {
    mockBillingSpaceId.mockReturnValue(null)
    const { result } = renderHook(() => useBillingPortal(SPACE_ID))

    await act(() => result.current.openPortal())

    expect(mockTrigger).not.toHaveBeenCalled()
    expect(navigateTo).not.toHaveBeenCalled()
  })

  it('stays put when the request fails', async () => {
    mockBillingSpaceId.mockReturnValue(SPACE_ID)
    mockTrigger.mockResolvedValue({ error: { status: 403 } })
    const { result } = renderHook(() => useBillingPortal(SPACE_ID))

    await act(() => result.current.openPortal())

    expect(mockTrigger).toHaveBeenCalled()
    expect(navigateTo).not.toHaveBeenCalled()
  })
})
