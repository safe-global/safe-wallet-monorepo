import { renderHook, waitFor } from '@testing-library/react'
import { useLogoutCallback, LOGGING_OUT_KEY } from '@/hooks/useLogoutCallback'
import { setUnauthenticated } from '@/store/authSlice'
import { logError } from '@/services/exceptions'

vi.mock('@/services/exceptions', async () => ({
  ...(await vi.importActual('@/services/exceptions')),
  logError: vi.fn(),
}))

const mockReconcileAuth = vi.fn()
vi.mock('@/store/reconcileAuth', () => ({
  default: (...args: unknown[]) => mockReconcileAuth(...args),
}))

const mockDispatch = vi.fn()
vi.mock('@/store', () => ({
  useAppDispatch: () => mockDispatch,
}))

describe('useLogoutCallback', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    mockReconcileAuth.mockResolvedValue('unauthenticated')
  })

  it('should do nothing when logging_out flag is not set', () => {
    renderHook(() => useLogoutCallback())

    expect(mockReconcileAuth).not.toHaveBeenCalled()
  })

  it('should call reconcileAuth and remove the flag when logging_out is set', async () => {
    sessionStorage.setItem(LOGGING_OUT_KEY, '1')

    renderHook(() => useLogoutCallback())

    await waitFor(() => {
      expect(mockReconcileAuth).toHaveBeenCalledWith(mockDispatch)
      expect(sessionStorage.getItem(LOGGING_OUT_KEY)).toBeNull()
    })
    expect(logError).not.toHaveBeenCalled()
  })

  it('should not process twice on re-render', async () => {
    sessionStorage.setItem(LOGGING_OUT_KEY, '1')

    const { rerender } = renderHook(() => useLogoutCallback())
    rerender()

    await waitFor(() => {
      expect(mockReconcileAuth).toHaveBeenCalledTimes(1)
    })
  })

  it('should log error 109 if reconcileAuth returns authenticated (logout did not clear session)', async () => {
    sessionStorage.setItem(LOGGING_OUT_KEY, '1')
    mockReconcileAuth.mockResolvedValue('authenticated')

    renderHook(() => useLogoutCallback())

    await waitFor(() => {
      expect(logError).toHaveBeenCalledWith('109: Error signing out')
      expect(mockDispatch).not.toHaveBeenCalledWith(setUnauthenticated())
      expect(sessionStorage.getItem(LOGGING_OUT_KEY)).toBeNull()
    })
  })

  it('should log error 109 and clear auth state on transient errors', async () => {
    sessionStorage.setItem(LOGGING_OUT_KEY, '1')
    mockReconcileAuth.mockResolvedValue('error')

    renderHook(() => useLogoutCallback())

    await waitFor(() => {
      expect(logError).toHaveBeenCalledWith('109: Error signing out')
      expect(mockDispatch).toHaveBeenCalledWith(setUnauthenticated())
      expect(sessionStorage.getItem(LOGGING_OUT_KEY)).toBeNull()
    })
  })
})
