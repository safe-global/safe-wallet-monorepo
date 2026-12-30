import { faker } from '@faker-js/faker'

import * as useOutreachSafeHook from '../../public/hooks/useIsOutreachSafe'
import * as useChainsHook from '@/hooks/useChains'
import * as useLocalStorageHook from '@/services/local-storage/useLocalStorage'
import { renderHook } from '@/tests/test-utils'
import { useIsTargetedFeature } from '../useIsTargetedFeature'
import type { TargetedFeatures } from '../useIsTargetedFeature'

vi.mock('../../constants', () => ({
  TARGETED_FEATURES: [
    { id: 1, feature: 'FEATURE_1' },
    { id: 2, feature: 'FEATURE_2' },
    { id: 3, feature: 'FEATURE_3' },
  ],
}))

const targetedFeatures = ['FEATURE_1', 'FEATURE_2', 'FEATURE_3']

describe('useIsTargetedFeature', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns true if the Safe is targeted and the feature is enabled', () => {
    const feature = faker.helpers.arrayElement(targetedFeatures)
    vi.spyOn(useChainsHook, 'useHasFeature').mockReturnValue(true)
    vi.spyOn(useOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false })
    vi.spyOn(useLocalStorageHook, 'default').mockReturnValue([[feature], vi.fn()])

    const { result } = renderHook(() => useIsTargetedFeature(feature as TargetedFeatures))

    expect(result.current).toBe(true)
  })

  it('returns true if the the feature is unlocked and enabled', () => {
    const feature = faker.helpers.arrayElement(targetedFeatures)
    vi.spyOn(useChainsHook, 'useHasFeature').mockReturnValue(true)
    vi.spyOn(useOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: false, loading: false })
    vi.spyOn(useLocalStorageHook, 'default').mockReturnValue([[feature], vi.fn()])

    const { result } = renderHook(() => useIsTargetedFeature(feature as TargetedFeatures))

    expect(result.current).toBe(true)
  })

  it('returns false if the Safe is targeted but the feature is disabled', () => {
    const feature = faker.helpers.arrayElement(targetedFeatures)
    vi.spyOn(useChainsHook, 'useHasFeature').mockReturnValue(false)
    vi.spyOn(useOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false })
    vi.spyOn(useLocalStorageHook, 'default').mockReturnValue([[], vi.fn()])

    const { result } = renderHook(() => useIsTargetedFeature(feature as TargetedFeatures))

    expect(result.current).toBe(false)
  })

  it('returns false if the Safe is targeted and the feature is unlocked', () => {
    const feature = faker.helpers.arrayElement(targetedFeatures)
    vi.spyOn(useChainsHook, 'useHasFeature').mockReturnValue(false)
    vi.spyOn(useOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false })
    vi.spyOn(useLocalStorageHook, 'default').mockReturnValue([[feature], vi.fn()])

    const { result } = renderHook(() => useIsTargetedFeature(feature as TargetedFeatures))

    expect(result.current).toBe(false)
  })

  it('caches targeted/enabled features', () => {
    const feature = faker.helpers.arrayElement(targetedFeatures)
    const setLocalStorageMock = vi.fn()
    vi.spyOn(useChainsHook, 'useHasFeature').mockReturnValue(true)
    vi.spyOn(useOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: false })
    vi.spyOn(useLocalStorageHook, 'default').mockReturnValue([[], setLocalStorageMock])

    renderHook(() => useIsTargetedFeature(feature as TargetedFeatures))

    expect(setLocalStorageMock).toHaveBeenCalledWith([feature])
  })

  it('does not unlock features while outreach targeting is loading', () => {
    const feature = faker.helpers.arrayElement(targetedFeatures)
    const setLocalStorageMock = vi.fn()
    vi.spyOn(useChainsHook, 'useHasFeature').mockReturnValue(true)
    vi.spyOn(useOutreachSafeHook, 'useIsOutreachSafe').mockReturnValue({ isTargeted: true, loading: true })
    vi.spyOn(useLocalStorageHook, 'default').mockReturnValue([[], setLocalStorageMock])

    const { result } = renderHook(() => useIsTargetedFeature(feature as TargetedFeatures))

    expect(result.current).toBe(false)
    expect(setLocalStorageMock).not.toHaveBeenCalled()
  })
})
