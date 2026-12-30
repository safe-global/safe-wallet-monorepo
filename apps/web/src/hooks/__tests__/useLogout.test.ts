/**
 * @vitest-environment-options {"url": "http://localhost:3000/"}
 */
import type * as GatewayModule from '@/config/gateway'
import type { Mock, MockInstance, MockedFunction } from 'vitest'
import { act } from '@testing-library/react'
import { renderHook } from '@/tests/test-utils'
import local from '@/services/local-storage/local'
import { EMPTY_WORKSPACE_DRAFT } from '@/features/spaces/public/store/workspaceDraftSlice'
import { fakeUserId, fakeWorkspaceName, workspaceDraftBuilder } from '@/tests/builders/workspaceDraft'
import useLogout from '@/hooks/useLogout'
import { LOGGING_OUT_KEY } from '@/hooks/useLogoutCallback'
import useOnboard from '@/hooks/wallets/useOnboard'
import useWallet from '@/hooks/wallets/useWallet'
import type { ConnectedWallet } from '@/hooks/wallets/useOnboard'
import type { OnboardAPI } from '@web3-onboard/core'

vi.mock('@/config/gateway', async () => {
  const { gatewayUrl } = await vi.importActual<typeof GatewayModule>('@/config/gateway')
  const base = 'https://safe-client.safe.global'
  return { GATEWAY_URL: base, gatewayUrl: (path: string) => gatewayUrl(path, base) }
})

vi.mock('@/hooks/wallets/useOnboard')
vi.mock('@/hooks/wallets/useWallet')

const mockUseOnboard = useOnboard as MockedFunction<typeof useOnboard>
const mockUseWallet = useWallet as MockedFunction<typeof useWallet>

describe('useLogout', () => {
  const originalLocation = { href: window.location.href }
  let submitSpy: Mock
  let appendChildSpy: MockInstance
  let removeChildSpy: MockInstance
  let capturedForm: HTMLFormElement | null = null
  let disconnectWalletSpy: Mock

  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    capturedForm = null

    disconnectWalletSpy = vi.fn().mockResolvedValue(undefined)
    mockUseOnboard.mockReturnValue({ disconnectWallet: disconnectWalletSpy } as unknown as OnboardAPI)
    mockUseWallet.mockReturnValue(null)

    submitSpy = vi.fn()
    appendChildSpy = vi.spyOn(document.body, 'appendChild').mockImplementation((node) => {
      if (node instanceof HTMLFormElement) {
        capturedForm = node
        node.submit = submitSpy
      }
      return node
    })
    removeChildSpy = vi.spyOn(document.body, 'removeChild').mockImplementation((node) => node)
  })

  afterEach(() => {
    appendChildSpy.mockRestore()
    removeChildSpy.mockRestore()
    window.history.replaceState(null, '', originalLocation.href)
  })

  it('clears the Workspace onboarding draft, so the next user starts with an empty form', async () => {
    const draft = workspaceDraftBuilder()
      .with({ ownerId: fakeUserId(), updatedAt: Date.now(), name: fakeWorkspaceName() })
      .build()
    const { result } = renderHook(() => useLogout(), { initialReduxState: { workspaceDraft: draft } })

    await act(async () => {
      await result.current.logout()
    })

    expect(local.getItem('workspaceDraft')).toEqual(EMPTY_WORKSPACE_DRAFT)
  })

  it('should write logging_out flag to sessionStorage before submitting', () => {
    const { result } = renderHook(() => useLogout())

    act(() => {
      result.current.logout()
    })

    expect(sessionStorage.getItem(LOGGING_OUT_KEY)).toBe('1')
    expect(submitSpy).toHaveBeenCalled()
  })

  it('should submit a form POST to the logout redirect endpoint', () => {
    const { result } = renderHook(() => useLogout())

    act(() => {
      result.current.logout()
    })

    expect(capturedForm).not.toBeNull()
    expect(capturedForm!.method).toBe('post')
    expect(capturedForm!.action).toBe('https://safe-client.safe.global/v1/auth/logout/redirect')

    const input = capturedForm!.querySelector('input[name="redirect_url"]') as HTMLInputElement
    expect(input).not.toBeNull()
    expect(input.value).toBe('http://localhost:3000/welcome/spaces')

    expect(submitSpy).toHaveBeenCalled()
  })

  it('should remove the form from the DOM after submitting', () => {
    const { result } = renderHook(() => useLogout())

    act(() => {
      result.current.logout()
    })

    expect(removeChildSpy).toHaveBeenCalledWith(capturedForm)
  })

  it('should disconnect the connected wallet before submitting the logout form', async () => {
    mockUseWallet.mockReturnValue({ label: 'MetaMask' } as ConnectedWallet)

    const { result } = renderHook(() => useLogout())

    await act(async () => {
      await result.current.logout()
    })

    expect(disconnectWalletSpy).toHaveBeenCalledWith({ label: 'MetaMask' })
    expect(disconnectWalletSpy.mock.invocationCallOrder[0]).toBeLessThan(submitSpy.mock.invocationCallOrder[0])
    expect(submitSpy).toHaveBeenCalled()
    expect(sessionStorage.getItem(LOGGING_OUT_KEY)).toBe('1')
  })

  it('should not attempt to disconnect when no wallet is connected', async () => {
    mockUseWallet.mockReturnValue(null)

    const { result } = renderHook(() => useLogout())

    await act(async () => {
      await result.current.logout()
    })

    expect(disconnectWalletSpy).not.toHaveBeenCalled()
    expect(submitSpy).toHaveBeenCalled()
  })
})
