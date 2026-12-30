import type { Mock } from 'vitest'
import { getWelcomeRoute } from '../getWelcomeRoute'
import { AppRoutes } from '@/config/routes'
import * as local from '@/services/local-storage/local'

vi.mock('@/services/local-storage/local', async () => ({
  ...(await vi.importActual('@/services/local-storage/local')),
  default: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() },
}))

describe('getWelcomeRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns the Trusted accounts tab when safes are added', () => {
    ;(local.default.getItem as Mock).mockReturnValue({ '1': { '0x123': {} } })

    expect(getWelcomeRoute()).toBe(AppRoutes.welcome.accounts)
  })

  it('returns the Workspaces tab when there are no added safes', () => {
    ;(local.default.getItem as Mock).mockReturnValue(null)

    expect(getWelcomeRoute()).toBe(AppRoutes.welcome.spaces)
  })

  it('returns the Workspaces tab when the added safes object is empty', () => {
    ;(local.default.getItem as Mock).mockReturnValue({})

    expect(getWelcomeRoute()).toBe(AppRoutes.welcome.spaces)
  })
})
