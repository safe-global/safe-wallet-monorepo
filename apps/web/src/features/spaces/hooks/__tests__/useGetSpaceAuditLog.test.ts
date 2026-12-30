import type { Mock, MockedFunction } from 'vitest'
import { renderHook } from '@testing-library/react'
import useGetSpaceAuditLog from '../useGetSpaceAuditLog'
import useGetSpaceAuditLogActors from '../useGetSpaceAuditLogActors'
import { useCurrentSpaceId } from '../../public/hooks/useCurrentSpaceId'
import { useAppSelector } from '@/store'
import {
  useSpaceAuditGetAuditLogV1Query,
  useSpaceAuditGetAuditLogActorsV1Query,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'

vi.mock('@/store', () => ({
  useAppSelector: vi.fn(),
}))
vi.mock('../../public/hooks/useCurrentSpaceId', () => ({
  useCurrentSpaceId: vi.fn(),
}))
vi.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {},
  useSpaceAuditGetAuditLogV1Query: vi.fn(() => ({})),
  useSpaceAuditGetAuditLogActorsV1Query: vi.fn(() => ({})),
}))

const mockUseAppSelector = useAppSelector as MockedFunction<typeof useAppSelector>
const mockUseCurrentSpaceId = useCurrentSpaceId as MockedFunction<typeof useCurrentSpaceId>
const mockAuditQuery = useSpaceAuditGetAuditLogV1Query as Mock
const mockActorsQuery = useSpaceAuditGetAuditLogActorsV1Query as Mock

describe('useGetSpaceAuditLog / useGetSpaceAuditLogActors skip behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each([
    ['not signed in', false, 'space-1', true],
    ['no current space', true, null, true],
    ['signed in with a space', true, 'space-1', false],
  ])('when %s, skip is %s', (_label, signedIn, spaceId, expectedSkip) => {
    mockUseAppSelector.mockReturnValue(signedIn)
    mockUseCurrentSpaceId.mockReturnValue(spaceId)

    renderHook(() => useGetSpaceAuditLog())
    renderHook(() => useGetSpaceAuditLogActors())

    expect(mockAuditQuery).toHaveBeenCalledWith(expect.anything(), { skip: expectedSkip })
    expect(mockActorsQuery).toHaveBeenCalledWith(expect.anything(), { skip: expectedSkip })
  })
})
