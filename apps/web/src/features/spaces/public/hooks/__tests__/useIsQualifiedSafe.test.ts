import type { Mock } from 'vitest'
import { renderHook } from '@testing-library/react'
import useIsQualifiedSafe from '../useIsQualifiedSafe'
import * as spacesQueries from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { spaceBuilder } from '@/tests/builders/space'

const MOCK_SPACE_UUID = '11111111-1111-1111-1111-111111111111'

vi.mock('../useCurrentSpaceId', () => ({
  useCurrentSpaceId: vi.fn(),
}))
vi.mock('@/store', () => ({
  useAppSelector: vi.fn(),
}))
vi.mock('@/store/authSlice', () => ({
  isAuthenticated: vi.fn(), // we never call it but the reference must exist
}))
vi.mock('@/hooks/useSafeAddressFromUrl', () => ({
  useSafeAddressFromUrl: vi.fn(),
}))
vi.mock('@/hooks/useChainId', () => ({
  default: vi.fn(),
}))
vi.mock('next/router', () => ({
  useRouter: vi.fn(),
}))
vi.mock('@/config/routes', () => ({
  AppRoutes: {
    apps: { index: '/apps' },
    swap: '/swap',
    stake: '/stake',
    balances: { nfts: '/balances/nfts', positions: '/balances/positions' },
    settings: { notifications: '/settings/notifications' },
    bridge: '/bridge',
    earn: '/earn',
    spaces: { index: '/spaces' },
    welcome: { spaces: '/welcome/spaces' },
  },
}))

import { useCurrentSpaceId } from '../useCurrentSpaceId'
import { useAppSelector } from '@/store'
import { useSafeAddressFromUrl } from '@/hooks/useSafeAddressFromUrl'
import useChainId from '@/hooks/useChainId'
import { useRouter } from 'next/router'

const baseRouterPath = '/safes/1/0xSafe1'

describe('useIsQualifiedSafe', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    ;(useCurrentSpaceId as Mock).mockReturnValue(MOCK_SPACE_UUID)
    ;(useAppSelector as Mock).mockReturnValue(true)
    ;(useSafeAddressFromUrl as Mock).mockReturnValue('0xSafe1')
    ;(useChainId as Mock).mockReturnValue('1')
    ;(useRouter as Mock).mockReturnValue({ pathname: baseRouterPath })
    vi.spyOn(spacesQueries, 'useSpacesGetOneV1Query').mockReturnValue({
      currentData: spaceBuilder().with({ uuid: MOCK_SPACE_UUID, name: 'My space' }).build(),
      refetch: vi.fn(),
    })
    vi.spyOn(spacesQueries, 'useSpaceSafesGetV1Query').mockReturnValue({
      currentData: { safes: { '1': ['0xSafe1'] } },
      refetch: vi.fn(),
    })
  })

  it('returns true when every prerequisite is fulfilled', () => {
    const { result } = renderHook(() => useIsQualifiedSafe())
    expect(result.current).toBe(true)
  })

  it('returns false when user is not signed in', () => {
    ;(useAppSelector as Mock).mockReturnValue(false)
    const { result } = renderHook(() => useIsQualifiedSafe())
    expect(result.current).toBe(false)
  })

  it('returns false when there is no current space id', () => {
    ;(useCurrentSpaceId as Mock).mockReturnValue(undefined)
    const { result } = renderHook(() => useIsQualifiedSafe())
    expect(result.current).toBe(false)
  })

  it('returns false when user is on a space route', () => {
    ;(useRouter as Mock).mockReturnValue({ pathname: '/spaces?spaceId=1' })
    const { result } = renderHook(() => useIsQualifiedSafe())
    expect(result.current).toBe(false)
  })

  it('returns false when the viewed Safe is not part of the current space', () => {
    vi.spyOn(spacesQueries, 'useSpaceSafesGetV1Query').mockReturnValue({
      currentData: { safes: { '1': ['0xOtherSafe'] } },
      refetch: vi.fn(),
    })

    const { result } = renderHook(() => useIsQualifiedSafe())
    expect(result.current).toBe(false)
  })
})
