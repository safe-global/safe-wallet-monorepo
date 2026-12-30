import type { Mock } from 'vitest'
import { faker } from '@faker-js/faker'
import { renderHook } from '@testing-library/react'
import { useSpaceFeatureGrant } from '../useSpaceFeatureGrant'

vi.mock('../../../hooks/billing/useBillingSpaceId', () => ({ useBillingSpaceId: vi.fn() }))
vi.mock('../../../hooks/billing/useSpaceEntitlements', () => ({ useSpaceEntitlements: vi.fn() }))

const mockUseBillingSpaceId = (await import('../../../hooks/billing/useBillingSpaceId')).useBillingSpaceId as Mock
const mockUseSpaceEntitlements = (await import('../../../hooks/billing/useSpaceEntitlements'))
  .useSpaceEntitlements as Mock

const SPACE_ID = faker.string.uuid()
const FEATURE = faker.word.noun()

const entitlements = (overrides: Record<string, unknown> = {}) => ({
  isEntitled: (feature: string) => feature === FEATURE,
  isLoading: false,
  isUninitialized: false,
  isError: false,
  plan: { name: faker.word.noun() },
  ...overrides,
})

describe('useSpaceFeatureGrant', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseBillingSpaceId.mockReturnValue(SPACE_ID)
    mockUseSpaceEntitlements.mockReturnValue(entitlements())
  })

  it('grants a feature the plan of the Workspace includes, with the plan name', () => {
    const state = entitlements()
    mockUseSpaceEntitlements.mockReturnValue(state)

    const { result } = renderHook(() => useSpaceFeatureGrant(SPACE_ID, FEATURE))

    expect(result.current).toEqual({
      isGranted: true,
      isError: false,
      hasBillingSpace: true,
      planName: state.plan.name,
    })
    expect(mockUseSpaceEntitlements).toHaveBeenCalledWith(SPACE_ID)
  })

  it('refuses a feature the plan does not include', () => {
    const { result } = renderHook(() => useSpaceFeatureGrant(SPACE_ID, faker.word.verb()))

    expect(result.current.isGranted).toBe(false)
  })

  it('refuses when no plan can be read: signed out, SAFE_PRO off or no Workspace', () => {
    mockUseBillingSpaceId.mockReturnValue(null)

    const { result } = renderHook(() => useSpaceFeatureGrant(SPACE_ID, FEATURE))

    expect(result.current).toEqual({ isGranted: false, isError: false, hasBillingSpace: false, planName: undefined })
  })

  it.each([
    ['loading', { isLoading: true }],
    ['not asked yet', { isUninitialized: true }],
  ])('does not know yet while the entitlements are %s', (_, overrides) => {
    mockUseSpaceEntitlements.mockReturnValue(entitlements(overrides))

    const { result } = renderHook(() => useSpaceFeatureGrant(SPACE_ID, FEATURE))

    expect(result.current).toEqual({ isGranted: undefined, isError: false, hasBillingSpace: true, planName: undefined })
  })

  it('reports the grant as unknown when the entitlements failed to load', () => {
    mockUseSpaceEntitlements.mockReturnValue(entitlements({ isError: true }))

    const { result } = renderHook(() => useSpaceFeatureGrant(SPACE_ID, FEATURE))

    expect(result.current).toEqual({ isGranted: undefined, isError: true, hasBillingSpace: true, planName: undefined })
  })
})
