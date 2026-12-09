import { faker } from '@faker-js/faker'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { renderHook } from '@/tests/test-utils'
import * as useChainsHooks from '@/hooks/useChains'
import { signedInAuthState } from '@/tests/builders/authState'
import { WORKSPACE_NOTES_ENTITLEMENT } from '../../../constants'
import { useIsWorkspacePro } from '../useIsWorkspacePro'

jest.mock('@/features/spaces/public/hooks/useSpaceFeatureGrant', () => ({ useSpaceFeatureGrant: jest.fn() }))

const mockUseSpaceFeatureGrant = jest.requireMock('@/features/spaces/public/hooks/useSpaceFeatureGrant')
  .useSpaceFeatureGrant as jest.Mock
const mockUseHasFeature = jest.spyOn(useChainsHooks, 'useHasFeature')

const SPACE_ID = faker.string.uuid()

const renderIsWorkspacePro = (spaceId: string | null = SPACE_ID, auth = signedInAuthState()) =>
  renderHook(() => useIsWorkspacePro(), {
    routerProps: { query: spaceId ? { spaceId } : {} },
    initialReduxState: { auth },
  })

describe('useIsWorkspacePro', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseHasFeature.mockReturnValue(true)
    mockUseSpaceFeatureGrant.mockReturnValue({ isGranted: true, isError: false, planName: faker.word.noun() })
  })

  it.each([true, false])('returns the Workspace plan grant for notes: %s', (isGranted) => {
    mockUseSpaceFeatureGrant.mockReturnValue({ isGranted, isError: false, planName: faker.word.noun() })

    const { result } = renderIsWorkspacePro()

    expect(result.current).toBe(isGranted)
    expect(mockUseSpaceFeatureGrant).toHaveBeenCalledWith(SPACE_ID, WORKSPACE_NOTES_ENTITLEMENT)
  })

  it('returns undefined while the grant is unknown', () => {
    mockUseSpaceFeatureGrant.mockReturnValue({ isGranted: undefined, isError: true, planName: undefined })

    const { result } = renderIsWorkspacePro()

    expect(result.current).toBeUndefined()
  })

  it('returns undefined when signed out, where no plan can be read', () => {
    mockUseSpaceFeatureGrant.mockReturnValue({ isGranted: false, isError: false, planName: undefined })

    const { result } = renderIsWorkspacePro(SPACE_ID, { ...signedInAuthState(), sessionExpiresAt: null })

    expect(result.current).toBeUndefined()
  })

  it('returns undefined for a Safe opened outside a Workspace', () => {
    const { result } = renderIsWorkspacePro(null)

    expect(result.current).toBeUndefined()
  })

  it('returns undefined with Safe Pro off, where no plan can be read', () => {
    mockUseHasFeature.mockImplementation((feature) => feature !== FEATURES.SAFE_PRO)
    mockUseSpaceFeatureGrant.mockReturnValue({ isGranted: false, isError: false, planName: undefined })

    const { result } = renderIsWorkspacePro()

    expect(result.current).toBeUndefined()
  })

  it('returns undefined and reads no plan with Workspace notes off', () => {
    mockUseHasFeature.mockReturnValue(false)

    const { result } = renderIsWorkspacePro()

    expect(result.current).toBeUndefined()
    expect(mockUseSpaceFeatureGrant).toHaveBeenCalledWith(null, WORKSPACE_NOTES_ENTITLEMENT)
  })
})
