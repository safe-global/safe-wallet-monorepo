import { act, renderHook } from '@testing-library/react'
import { cgwApi as spacesApi } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { useChangePlan } from '../useChangePlan'

const mockTriggerPreview = vi.fn()
const mockUpdate = vi.fn()
const mockUseSpaceSubscription = vi.fn()
const mockBillingSpaceId = vi.fn<(...args: []) => string | null>()
let mockPreviewState: Record<string, unknown> = { data: undefined, isFetching: false, error: undefined }
vi.mock('@safe-global/store/gateway/AUTO_GENERATED/billing', async () => ({
  ...(await vi.importActual('@safe-global/store/gateway/AUTO_GENERATED/billing')),
  useLazyBillingPreviewSubscriptionUpdateV1Query: () => [mockTriggerPreview, mockPreviewState],
  useBillingUpdateSubscriptionV1Mutation: () => [mockUpdate, { isLoading: false, error: undefined }],
}))
vi.mock('../useBillingSpaceId', () => ({ useBillingSpaceId: () => mockBillingSpaceId() }))
const mockDispatch = vi.fn()
vi.mock('@/store', () => ({ useAppDispatch: () => mockDispatch }))
vi.mock('../useSpaceSubscription', () => ({ useSpaceSubscription: () => mockUseSpaceSubscription() }))

const SPACE_ID = '11111111-1111-1111-1111-111111111111'

describe('useChangePlan', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockBillingSpaceId.mockReturnValue(SPACE_ID)
    mockUseSpaceSubscription.mockReturnValue({ subscription: { id: 'sub_1' }, status: 'trialing' })
    mockPreviewState = { data: undefined, isFetching: false, error: undefined }
  })

  it('previews and applies a plan change on the live subscription', async () => {
    mockUpdate.mockResolvedValue({ data: { subscriptionId: 'sub_1', success: true } })
    const { result } = renderHook(() => useChangePlan())

    expect(result.current.canChange).toBe(true)
    act(() => result.current.previewChange('price_starter'))
    expect(mockTriggerPreview).toHaveBeenCalledWith({
      spaceId: SPACE_ID,
      subscriptionId: 'sub_1',
      planId: 'price_starter',
    })

    let ok = false
    await act(async () => {
      ok = await result.current.changePlan('price_starter', 'pl_starter')
    })
    expect(mockUpdate).toHaveBeenCalledWith({
      spaceId: SPACE_ID,
      subscriptionId: 'sub_1',
      updateSubscriptionDto: { planId: 'price_starter', paymentLinkId: 'pl_starter' },
    })
    expect(ok).toBe(true)
  })

  it('sends the Safes to remove with the change and refreshes the Workspace Safes', async () => {
    mockUpdate.mockResolvedValue({ data: { subscriptionId: 'sub_1', success: true } })
    const removed = [{ chainId: '1', address: '0xB' }]
    const { result } = renderHook(() => useChangePlan())

    let ok = false
    await act(async () => {
      ok = await result.current.changePlan('price_starter', 'pl_starter', removed)
    })

    expect(mockUpdate).toHaveBeenCalledWith({
      spaceId: SPACE_ID,
      subscriptionId: 'sub_1',
      updateSubscriptionDto: { planId: 'price_starter', paymentLinkId: 'pl_starter', removedSafes: removed },
    })
    expect(ok).toBe(true)
    expect(mockDispatch).toHaveBeenCalledWith(spacesApi.util.invalidateTags(['spaces']))
  })

  it('refreshes the Workspace Safes when a change with removals fails, as they may be gone already', async () => {
    mockUpdate.mockResolvedValue({ error: { status: 502 } })
    const { result } = renderHook(() => useChangePlan())

    let ok = true
    await act(async () => {
      ok = await result.current.changePlan('price_starter', 'pl_starter', [{ chainId: '1', address: '0xB' }])
    })

    expect(ok).toBe(false)
    expect(mockDispatch).toHaveBeenCalledWith(spacesApi.util.invalidateTags(['spaces']))
  })

  it('leaves the Workspace Safes alone when nothing is removed', async () => {
    mockUpdate.mockResolvedValue({ data: { subscriptionId: 'sub_1', success: true } })
    const { result } = renderHook(() => useChangePlan())

    await act(async () => {
      await result.current.changePlan('price_starter', 'pl_starter', [])
    })

    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ updateSubscriptionDto: { planId: 'price_starter', paymentLinkId: 'pl_starter' } }),
    )
    expect(mockDispatch).not.toHaveBeenCalledWith(spacesApi.util.invalidateTags(['spaces']))
  })

  it('reports a failed change', async () => {
    mockUpdate.mockResolvedValue({ error: { status: 409 } })
    const { result } = renderHook(() => useChangePlan())

    let ok = true
    await act(async () => {
      ok = await result.current.changePlan('price_starter', 'pl_starter')
    })
    expect(ok).toBe(false)
  })

  it.each([
    [
      'there is no live subscription',
      () => mockUseSpaceSubscription.mockReturnValue({ subscription: undefined, status: 'none' }),
    ],
    [
      'the subscription lapsed',
      () => mockUseSpaceSubscription.mockReturnValue({ subscription: { id: 'sub_1' }, status: 'canceled' }),
    ],
    ['billing is gated', () => mockBillingSpaceId.mockReturnValue(null)],
  ])('cannot change and does nothing when %s', async (_, arrange) => {
    arrange()
    const { result } = renderHook(() => useChangePlan())

    expect(result.current.canChange).toBe(false)
    act(() => result.current.previewChange('price_starter'))
    let ok = true
    await act(async () => {
      ok = await result.current.changePlan('price_starter', 'pl_starter')
    })
    expect(mockTriggerPreview).not.toHaveBeenCalled()
    expect(mockUpdate).not.toHaveBeenCalled()
    expect(ok).toBe(false)
  })
})
