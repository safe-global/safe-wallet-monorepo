import type { Mock } from 'vitest'
import { renderHook } from '@testing-library/react'
import { trackEvent } from '@/services/analytics'
import { SPACE_EVENTS } from '@/services/analytics/events/spaces'
import useTrackSpace from '../useTrackSpace'
import type { AllSafeItems } from '@/hooks/safes/useAllSafesGrouped'
import type { MemberDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'

vi.mock('@/services/analytics', () => ({
  trackEvent: vi.fn(),
}))

vi.mock('@/services/analytics/events/spaces', () => ({
  SPACE_EVENTS: {
    TOTAL_SAFE_ACCOUNTS: { action: 'Total safes added to space', category: 'spaces' },
    TOTAL_ACTIVE_MEMBERS: { action: 'Total active members in space', category: 'spaces' },
  },
}))

const mockTrackEvent = trackEvent as Mock

describe('useTrackSpace', () => {
  const safes = [{ id: '1' }, { id: '2' }] as unknown as AllSafeItems
  const members = [{ id: 'm1' }, { id: 'm2' }, { id: 'm3' }] as unknown as MemberDto[]

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('tracks total safe accounts on mount', () => {
    renderHook(() => useTrackSpace(safes, members))

    expect(mockTrackEvent).toHaveBeenCalledWith(
      {
        ...SPACE_EVENTS.TOTAL_SAFE_ACCOUNTS,
        label: safes.length,
      },
      undefined,
    )
  })

  it('tracks total active members on mount', () => {
    renderHook(() => useTrackSpace(safes, members))

    expect(mockTrackEvent).toHaveBeenCalledWith(
      {
        ...SPACE_EVENTS.TOTAL_ACTIVE_MEMBERS,
        label: members.length,
      },
      undefined,
    )
  })

  it('tracks each event only once per instance even if deps change', () => {
    const { rerender } = renderHook(({ s, m }: { s: AllSafeItems; m: MemberDto[] }) => useTrackSpace(s, m), {
      initialProps: { s: safes, m: members },
    })

    const updatedSafes = [...safes, { id: '3' }] as unknown as AllSafeItems
    const updatedMembers = [...members, { id: 'm4' }] as unknown as MemberDto[]

    rerender({ s: updatedSafes, m: updatedMembers })

    expect(mockTrackEvent).toHaveBeenCalledTimes(2)
  })

  it('tracks independently per instance (no shared module state)', () => {
    renderHook(() => useTrackSpace(safes, members))
    renderHook(() => useTrackSpace(safes, members))

    expect(mockTrackEvent).toHaveBeenCalledTimes(4)
  })
})
