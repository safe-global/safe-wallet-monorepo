import { faker } from '@faker-js/faker'
import { initialState as settings } from '@/store/settingsSlice'
import { act, renderHook, waitFor } from '@/tests/test-utils'
import { getPolicyGuardAddress } from '../../services/policyEngineDeployments'
import { readWithChainProvider } from '../../../store/readWithChainProvider'
import { usePolicyGuardDelayRead } from '../usePolicyGuardDelayRead'

jest.mock('../../../store/readWithChainProvider', () => ({ readWithChainProvider: jest.fn() }))

const SEPOLIA = '11155111'
const GUARD = getPolicyGuardAddress(SEPOLIA)
const FAILED_READ = { error: new Error('RPC unavailable') }

const mockRead = jest.mocked(readWithChainProvider)

describe('usePolicyGuardDelayRead', () => {
  beforeEach(() => mockRead.mockReset())

  it('should return the delay that the guard states', async () => {
    mockRead.mockResolvedValue({ data: 600 })

    const { result } = renderHook(() => usePolicyGuardDelayRead(SEPOLIA, GUARD))

    await waitFor(() => expect(result.current).toMatchObject({ delaySeconds: 600, isError: false }))
  })

  it('should return no delay for a known guard, when the read failed', async () => {
    mockRead.mockResolvedValue(FAILED_READ)

    const { result } = renderHook(() => usePolicyGuardDelayRead(SEPOLIA, GUARD))

    await waitFor(() => expect(result.current).toMatchObject({ delaySeconds: undefined, isError: true }))
  })

  it('should keep the error until the guard answers, when it reads again after a failure', async () => {
    let answer: (read: { data: number }) => void = () => {}
    mockRead.mockResolvedValueOnce(FAILED_READ)
    mockRead.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const onRender = jest.fn()
    const { result } = renderHook(() => {
      onRender()
      return usePolicyGuardDelayRead(SEPOLIA, GUARD)
    })
    await waitFor(() => expect(result.current.isError).toBe(true))
    onRender.mockClear()

    act(() => {
      result.current.refetch()
    })
    await waitFor(() => expect(onRender).toHaveBeenCalled())

    expect(result.current).toMatchObject({ delaySeconds: undefined, isError: true })

    await act(async () => answer({ data: 600 }))

    await waitFor(() => expect(result.current).toMatchObject({ delaySeconds: 600, isError: false }))
  })

  it('should read through the custom RPC, when the settings have one for the chain', async () => {
    const customRpc = faker.internet.url()
    mockRead.mockResolvedValue({ data: 600 })

    renderHook(() => usePolicyGuardDelayRead(SEPOLIA, GUARD), {
      initialReduxState: { settings: { ...settings, env: { ...settings.env, rpc: { [SEPOLIA]: customRpc } } } },
    })

    await waitFor(() =>
      expect(mockRead).toHaveBeenCalledWith(expect.anything(), SEPOLIA, customRpc, expect.any(Function)),
    )
  })

  it('should read nothing, when no guard is given', () => {
    renderHook(() => usePolicyGuardDelayRead(SEPOLIA))

    expect(mockRead).not.toHaveBeenCalled()
  })
})
