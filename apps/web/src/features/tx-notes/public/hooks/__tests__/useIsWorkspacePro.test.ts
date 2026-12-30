import type { Mock } from 'vitest'
import { faker } from '@faker-js/faker'
import { renderHook } from '@/tests/test-utils'
import * as useChainsHooks from '@/hooks/useChains'
import { WORKSPACE_NOTES_ENTITLEMENT } from '../../../constants'
import { useIsWorkspacePro } from '../useIsWorkspacePro'

vi.mock('@/features/spaces/public/hooks/useSpaceFeatureGrant', () => ({ useSpaceFeatureGrant: vi.fn() }))

const mockUseSpaceFeatureGrant = (await import('@/features/spaces/public/hooks/useSpaceFeatureGrant'))
  .useSpaceFeatureGrant as Mock
const mockUseHasFeature = vi.spyOn(useChainsHooks, 'useHasFeature')

const SPACE_ID = faker.string.uuid()

const grant = (isGranted: boolean | undefined, hasBillingSpace = true) => ({
  isGranted,
  isError: false,
  hasBillingSpace,
  planName: faker.word.noun(),
})

const renderIsWorkspacePro = (spaceId: string | null = SPACE_ID) =>
  renderHook(() => useIsWorkspacePro(), { routerProps: { query: spaceId ? { spaceId } : {} } })

describe('useIsWorkspacePro', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseHasFeature.mockReturnValue(true)
    mockUseSpaceFeatureGrant.mockReturnValue(grant(true))
  })

  it.each([true, false])('returns the Workspace plan grant for notes: %s', (isGranted) => {
    mockUseSpaceFeatureGrant.mockReturnValue(grant(isGranted))

    const { result } = renderIsWorkspacePro()

    expect(result.current).toBe(isGranted)
    expect(mockUseSpaceFeatureGrant).toHaveBeenCalledWith(SPACE_ID, WORKSPACE_NOTES_ENTITLEMENT)
  })

  it('returns undefined while the grant is unknown', () => {
    mockUseSpaceFeatureGrant.mockReturnValue(grant(undefined))

    const { result } = renderIsWorkspacePro()

    expect(result.current).toBeUndefined()
  })

  it('returns undefined when the Workspace has no billing space', () => {
    mockUseSpaceFeatureGrant.mockReturnValue(grant(false, false))

    const { result } = renderIsWorkspacePro()

    expect(result.current).toBeUndefined()
  })

  it('returns undefined and reads no plan with Workspace notes off', () => {
    mockUseHasFeature.mockReturnValue(false)
    mockUseSpaceFeatureGrant.mockReturnValue(grant(false, false))

    const { result } = renderIsWorkspacePro()

    expect(result.current).toBeUndefined()
    expect(mockUseSpaceFeatureGrant).toHaveBeenCalledWith(null, WORKSPACE_NOTES_ENTITLEMENT)
  })
})
