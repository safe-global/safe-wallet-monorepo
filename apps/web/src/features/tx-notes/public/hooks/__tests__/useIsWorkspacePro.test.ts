import { faker } from '@faker-js/faker'
import { renderHook } from '@/tests/test-utils'
import * as useChainsHooks from '@/hooks/useChains'
import { WORKSPACE_NOTES_ENTITLEMENT } from '../../../constants'
import { useIsWorkspacePro } from '../useIsWorkspacePro'

jest.mock('@/features/spaces/public/hooks/useSpaceFeatureGrant', () => ({ useSpaceFeatureGrant: jest.fn() }))

const mockUseSpaceFeatureGrant = jest.requireMock('@/features/spaces/public/hooks/useSpaceFeatureGrant')
  .useSpaceFeatureGrant as jest.Mock
const mockUseHasFeature = jest.spyOn(useChainsHooks, 'useHasFeature')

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
    jest.clearAllMocks()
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

  it('returns undefined where no plan can be read: signed out, Safe Pro off or outside a Workspace', () => {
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
