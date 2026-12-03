import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type { MemberDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { signedInAuthState } from '@/tests/builders/authState'
import { memberBuilder, memberUserBuilder } from '@/tests/builders/member'
import { spaceBuilder } from '@/tests/builders/space'
import { WORKSPACE_NOTES_ENTITLEMENT } from '../../constants'
import { countOutsideSigners, useWorkspaceNoteAccess } from '../useWorkspaceNoteAccess'

jest.mock('@/hooks/useSafeInfo', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('@/features/spaces/public/hooks/useSpaceFeatureGrant', () => ({ useSpaceFeatureGrant: jest.fn() }))
jest.mock('@/features/spaces/public/hooks/useSpaceMembers', () => ({ useSpaceMembersByStatus: jest.fn() }))
jest.mock('@/features/spaces/public/hooks/useSafeWorkspaceCheck', () => ({ useIsWorkspaceSessionPending: jest.fn() }))

const mockUseSafeInfo = jest.requireMock('@/hooks/useSafeInfo').default as jest.Mock
const mockUseSpaceFeatureGrant = jest.requireMock('@/features/spaces/public/hooks/useSpaceFeatureGrant')
  .useSpaceFeatureGrant as jest.Mock
const mockUseSpaceMembersByStatus = jest.requireMock('@/features/spaces/public/hooks/useSpaceMembers')
  .useSpaceMembersByStatus as jest.Mock

const mockUseIsWorkspaceSessionPending = jest.requireMock('@/features/spaces/public/hooks/useSafeWorkspaceCheck')
  .useIsWorkspaceSessionPending as jest.Mock

const SPACE_ID = faker.string.uuid()

const owner = (value = fakerChecksummedAddress()) => ({ value })
const memberWith = (address: string | null): MemberDto =>
  memberBuilder()
    .with({ user: memberUserBuilder().with({ address }).build() })
    .build()

const signedOutAuthState = () => ({ ...signedInAuthState(), sessionExpiresAt: null })

const renderAccess = ({
  spaceId = SPACE_ID,
  auth = signedInAuthState(),
}: { spaceId?: string | null; auth?: ReturnType<typeof signedInAuthState> } = {}) =>
  renderHook(() => useWorkspaceNoteAccess(), {
    initialReduxState: { auth },
    routerProps: { query: spaceId ? { spaceId } : {} },
  })

describe('countOutsideSigners', () => {
  it('counts the owners no active member signs in with, whatever the address case', () => {
    const inside = fakerChecksummedAddress()
    const owners = [owner(inside), owner(), owner()]

    expect(countOutsideSigners(owners, [memberWith(inside.toLowerCase()), memberWith(null)])).toBe(2)
  })

  it('counts none before the members have loaded', () => {
    expect(countOutsideSigners([owner(), owner()], [])).toBe(0)
  })
})

describe('useWorkspaceNoteAccess', () => {
  const planName = faker.word.noun()

  beforeEach(() => {
    jest.clearAllMocks()
    mockUseSafeInfo.mockReturnValue({ safe: { owners: [] } })
    mockUseSpaceMembersByStatus.mockReturnValue({ activeMembers: [], invitedMembers: [] })
    mockUseSpaceFeatureGrant.mockReturnValue({ isGranted: true, isError: false, planName })
    mockUseIsWorkspaceSessionPending.mockReturnValue(false)
    server.use(http.get(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}`, () => HttpResponse.json(spaceBuilder().build())))
  })

  it('lets a signed-in member of a Workspace whose plan has notes write one, naming the Workspace', async () => {
    const space = spaceBuilder().build()
    server.use(http.get(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}`, () => HttpResponse.json(space)))

    const { result } = renderAccess()

    expect(result.current?.access).toBe('ready')
    await waitFor(() => expect(result.current?.workspaceName).toBe(space.name))
    expect(result.current).toMatchObject({ spaceId: SPACE_ID, planName, outsideSigners: 0 })
    expect(mockUseSpaceFeatureGrant).toHaveBeenCalledWith(SPACE_ID, WORKSPACE_NOTES_ENTITLEMENT)
  })

  it('locks the field when the plan of the Workspace has no notes', () => {
    mockUseSpaceFeatureGrant.mockReturnValue({ isGranted: false, isError: false, planName })

    const { result } = renderAccess()

    expect(result.current).toMatchObject({ access: 'lockedPlan', planName })
  })

  it('reads as a Free plan when the plan has no name', () => {
    mockUseSpaceFeatureGrant.mockReturnValue({ isGranted: false, isError: false, planName: undefined })

    const { result } = renderAccess()

    expect(result.current?.planName).toBe('Free')
  })

  it('asks a signed-out user to sign in', () => {
    const { result } = renderAccess({ auth: signedOutAuthState() })

    expect(result.current?.access).toBe('signedOut')
  })

  it('offers Safe Pro for a Safe open outside a Workspace', () => {
    const { result } = renderAccess({ spaceId: null })

    expect(result.current).toMatchObject({ access: 'noWorkspace', spaceId: null })
  })

  it('is unknown while the session is checked', () => {
    mockUseIsWorkspaceSessionPending.mockReturnValue(true)

    const { result } = renderAccess()

    expect(result.current).toBeUndefined()
  })

  it('is unknown while the plan of the Workspace loads', () => {
    mockUseSpaceFeatureGrant.mockReturnValue({ isGranted: undefined, isError: false, planName: undefined })

    const { result } = renderAccess()

    expect(result.current).toBeUndefined()
  })

  // CGW checks the plan before proposing; a refused note is proposed without it, with a warning
  it('lets the member write when the plan cannot be read, leaving the check to CGW', () => {
    mockUseSpaceFeatureGrant.mockReturnValue({ isGranted: undefined, isError: true, planName: undefined })

    const { result } = renderAccess()

    expect(result.current?.access).toBe('ready')
  })

  it('still asks a signed-out user to sign in when the plan cannot be read', () => {
    mockUseSpaceFeatureGrant.mockReturnValue({ isGranted: undefined, isError: true, planName: undefined })

    const { result } = renderAccess({ auth: signedOutAuthState() })

    expect(result.current?.access).toBe('signedOut')
  })

  it('counts the signers of the Safe outside the Workspace', () => {
    const inside = fakerChecksummedAddress()
    mockUseSafeInfo.mockReturnValue({ safe: { owners: [owner(inside), owner(), owner()] } })
    mockUseSpaceMembersByStatus.mockReturnValue({ activeMembers: [memberWith(inside)], invitedMembers: [] })

    const { result } = renderAccess()

    expect(result.current?.outsideSigners).toBe(2)
  })
})
