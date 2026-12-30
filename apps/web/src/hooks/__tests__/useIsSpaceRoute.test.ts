import type { Mock } from 'vitest'
import { renderHook } from '@testing-library/react'
import { usePathname } from 'next/navigation'
import { useIsSpaceRoute } from '../useIsSpaceRoute'

vi.mock('next/navigation', () => ({
  usePathname: vi.fn(),
}))

let mockUrlSpaceId: string | null = null
vi.mock('@/hooks/useUrlSpaceId', () => ({
  useUrlSpaceId: () => mockUrlSpaceId,
}))

const mockUsePathname = usePathname as Mock

describe('useIsSpaceRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUrlSpaceId = '11111111-1111-1111-1111-111111111111'
  })

  it('returns true on /spaces', () => {
    mockUsePathname.mockReturnValue('/spaces')
    const { result } = renderHook(() => useIsSpaceRoute())
    expect(result.current).toBe(true)
  })

  it('returns true on a prefix route like /spaces/settings', () => {
    mockUsePathname.mockReturnValue('/spaces/settings')
    const { result } = renderHook(() => useIsSpaceRoute())
    expect(result.current).toBe(true)
  })

  it('returns true on the Workspace reports', () => {
    mockUsePathname.mockReturnValue('/spaces/reports')
    const { result } = renderHook(() => useIsSpaceRoute())
    expect(result.current).toBe(true)
  })

  it('returns true on a nested prefix route like /spaces/settings/general', () => {
    mockUsePathname.mockReturnValue('/spaces/settings/general')
    const { result } = renderHook(() => useIsSpaceRoute())
    expect(result.current).toBe(true)
  })

  // Unregistered space routes render without a sidebar (useIsSidebarRoute needs `?safe=`, which
  // spaces routes never carry), so every space page must be listed here.
  it('returns true on /spaces/policies', () => {
    mockUsePathname.mockReturnValue('/spaces/policies')
    const { result } = renderHook(() => useIsSpaceRoute())
    expect(result.current).toBe(true)
  })

  it('does not match a prefix-overlap like /spaces/policies-foo', () => {
    mockUsePathname.mockReturnValue('/spaces/policies-foo')
    const { result } = renderHook(() => useIsSpaceRoute())
    expect(result.current).toBe(false)
  })

  it('returns true on /spaces/transactions', () => {
    mockUsePathname.mockReturnValue('/spaces/transactions')
    const { result } = renderHook(() => useIsSpaceRoute())
    expect(result.current).toBe(true)
  })

  it('returns true on /spaces/assets', () => {
    mockUsePathname.mockReturnValue('/spaces/assets')
    const { result } = renderHook(() => useIsSpaceRoute())
    expect(result.current).toBe(true)
  })

  it('does not match a prefix-overlap like /spaces/settings-foo', () => {
    mockUsePathname.mockReturnValue('/spaces/settings-foo')
    const { result } = renderHook(() => useIsSpaceRoute())
    expect(result.current).toBe(false)
  })

  it('returns false on a non-spaces route', () => {
    mockUsePathname.mockReturnValue('/welcome')
    const { result } = renderHook(() => useIsSpaceRoute())
    expect(result.current).toBe(false)
  })

  it('returns false when the URL has no Workspace, even on a matching route', () => {
    mockUrlSpaceId = null
    mockUsePathname.mockReturnValue('/spaces')
    const { result } = renderHook(() => useIsSpaceRoute())
    expect(result.current).toBe(false)
  })

  it('returns false when pathname is null', () => {
    mockUsePathname.mockReturnValue(null)
    const { result } = renderHook(() => useIsSpaceRoute())
    expect(result.current).toBe(false)
  })
})
