import type { Mock } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import IndexPage from '../../pages/index'
import { AppRoutes } from '@/config/routes'
import * as router from 'next/router'
import * as local from '@/services/local-storage/local'

const mockReplace = vi.fn()

vi.mock('next/router', () => ({
  useRouter: vi.fn(),
}))

vi.mock('@/services/local-storage/local', async () => ({
  ...(await vi.importActual('@/services/local-storage/local')),
  default: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() },
}))

const setup = ({
  isReady = true,
  pathname = AppRoutes.index,
  query = {} as Record<string, string>,
  addedSafes,
}: {
  isReady?: boolean
  pathname?: string
  query?: Record<string, string>
  addedSafes?: unknown
} = {}) => {
  ;(router.useRouter as Mock).mockReturnValue({ isReady, pathname, query, replace: mockReplace })
  ;(local.default.getItem as Mock).mockReturnValue(addedSafes ?? null)
}

describe('IndexPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('lands on the Workspaces tab when no safes are added', async () => {
    setup({ addedSafes: null })

    render(<IndexPage />)

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({ pathname: AppRoutes.welcome.spaces, query: undefined }),
    )
  })

  it('forwards ?chain= when redirecting to the Workspaces tab', async () => {
    setup({ addedSafes: null, query: { chain: 'eth' } })

    render(<IndexPage />)

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({ pathname: AppRoutes.welcome.spaces, query: { chain: 'eth' } }),
    )
  })

  it('lands on the My accounts tab when safes are added', async () => {
    setup({ addedSafes: { '1': { '0x123': {} } } })

    render(<IndexPage />)

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({ pathname: AppRoutes.welcome.accounts, query: undefined }),
    )
  })

  it('does not redirect before the router is ready', () => {
    setup({ isReady: false })

    render(<IndexPage />)

    expect(mockReplace).not.toHaveBeenCalled()
  })
})
