import { act, renderHook, waitFor } from '@testing-library/react'
import { id, Interface, ZeroAddress } from 'ethers'
import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import type { MetaTransactionData, SafeTransactionData } from '@safe-global/types-kit'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { encodeGuardCheck } from '@safe-global/utils/services/policy-guard'
import ErrorCodes from '@safe-global/utils/services/exceptions/ErrorCodes'
import { getRpcErrorContext } from '@/hooks/wallets/rpcEndpointInfo'
import * as safeInfo from '@/hooks/useSafeInfo'
import * as web3 from '@/hooks/wallets/web3ReadOnly'
import * as chains from '@/hooks/useChains'
import { logError } from '@/services/exceptions'
import { useGuardPolicyChecks } from '../useGuardPolicyChecks'

jest.mock('@/services/exceptions', () => ({ logError: jest.fn() }))

const SAFE = '0xB4117948d9977ad44b4dadBA5D6E7e3793b78e97'
const SEPOLIA = '11155111'
const POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN = '0xf72B9e66c1d76B30D1bAc9d06254125467DAD488'
const POLICY_GUARD_DELAY_5MIN_EXPIRY_7D = '0x670AD3afc0D4349070C5047B1Ac127BFa1Ee961B'
const OTHER_GUARD = '0x1111111111111111111111111111111111111111'
const NOTHING_CHECKED = { verdict: undefined, transfers: [], isPending: false }
const ACCESS_DENIED = { code: 'CALL_EXCEPTION', data: '0x0504a20d' + '0'.repeat(64) }
const NON_ZERO_GAS_PRICE = { code: 'CALL_EXCEPTION', data: id('NonZeroGasPrice()').slice(0, 10) }
const RATE_LIMIT = Object.assign(new Error('Too Many Requests'), {
  code: 'SERVER_ERROR',
  response: { statusCode: 429 },
})

const NO_GAS = { safeTxGas: '0', baseGas: '0', gasPrice: '0', gasToken: ZeroAddress, refundReceiver: ZeroAddress }

const nativeTransfer = (gas: Partial<SafeTransactionData> = {}) =>
  safeTxBuilder()
    .with({
      data: safeTxDataBuilder()
        .with({ to: fakerChecksummedAddress(), value: '1', data: '0x', operation: 0, ...NO_GAS, ...gas })
        .build(),
    })
    .build()

const nativeTransferCall = (to: string) => ({ to, value: '1', data: '0x', operation: 0 })
const contractCall = (to: string) => ({ to, value: '0', data: '0x12345678', operation: 0 })

const batchTo = (recipients: string[]) => batchOf(recipients.map(nativeTransferCall))

const batchOf = (calls: MetaTransactionData[]) => {
  const to = getMultiSendCallOnlyDeployment({ version: '1.4.1', network: SEPOLIA })?.networkAddresses[SEPOLIA] ?? ''
  const data = new Interface(['function multiSend(bytes)']).encodeFunctionData('multiSend', [
    encodeMultiSendData(calls),
  ])
  return nativeTransfer({ to, value: '0', data, operation: 1 })
}

const refusingCallsWith = (addresses: string[], error: unknown) =>
  jest.fn(async ({ data }: { data: string }) => {
    if (addresses.some((address) => data.toLowerCase().includes(address.slice(2).toLowerCase()))) {
      throw error
    }
    return '0x'
  })

const mockSafe = (guard: string | null, chainId = SEPOLIA) =>
  jest.spyOn(safeInfo, 'default').mockReturnValue({
    safeAddress: SAFE,
    safe: { chainId, guard: guard ? { value: guard } : null },
  } as never)

const mockProvider = (call: jest.Mock) => {
  const provider = { call }
  jest.spyOn(web3, 'useWeb3ReadOnly').mockReturnValue(provider as never)
  return provider
}

describe('useGuardPolicyChecks', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(chains, 'useHasFeature').mockReturnValue(true)
  })
  afterEach(() => jest.restoreAllMocks())

  it.each([
    ['no guard', null],
    ['a guard that is not a policy guard', OTHER_GUARD],
  ])('asks nothing when the Safe has %s', async (_label, guard) => {
    mockSafe(guard)
    const safeTx = nativeTransfer()
    const call = jest.fn()
    mockProvider(call)

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() => expect(result.current).toEqual(NOTHING_CHECKED))
    expect(call).not.toHaveBeenCalled()
  })

  it('should, when the guard is a policy guard deployed only on other chains, ask nothing', async () => {
    mockSafe(POLICY_GUARD_DELAY_5MIN_EXPIRY_7D, '84532')
    const safeTx = nativeTransfer()
    const call = jest.fn()
    mockProvider(call)

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() => expect(result.current).toEqual(NOTHING_CHECKED))
    expect(call).not.toHaveBeenCalled()
  })

  it('asks nothing while the policy feature is off', async () => {
    jest.spyOn(chains, 'useHasFeature').mockReturnValue(false)
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const safeTx = nativeTransfer()
    const call = jest.fn()
    mockProvider(call)

    renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() => expect(call).not.toHaveBeenCalled())
  })

  it('asks the guard as the Safe and reports a permitted transaction', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const safeTx = nativeTransfer()
    const call = jest.fn().mockResolvedValue('0x')
    mockProvider(call)

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() => expect(result.current.verdict).toEqual({ status: 'allowed' }))
    expect(call.mock.calls).toEqual([
      [
        {
          from: SAFE,
          to: POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN,
          data: encodeGuardCheck({ ...safeTx.data, operation: 0 }),
        },
      ],
    ])
  })

  it('should, when another guard is given, ask it instead of the transaction guard of the Safe', async () => {
    mockSafe(null)
    const safeTx = nativeTransfer()
    const call = jest.fn().mockResolvedValue('0x')
    mockProvider(call)

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true, POLICY_GUARD_DELAY_5MIN_EXPIRY_7D))

    await waitFor(() => expect(result.current.verdict).toEqual({ status: 'allowed' }))
    expect(call).toHaveBeenCalledWith(expect.objectContaining({ to: POLICY_GUARD_DELAY_5MIN_EXPIRY_7D }))
  })

  it('is pending and gives no verdict before the guard has answered', () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const safeTx = nativeTransfer()
    mockProvider(jest.fn().mockReturnValue(new Promise(() => {})))

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    expect(result.current).toMatchObject({ verdict: undefined, isPending: true })
  })

  it('should, when the transaction changes after a pass, drop the pass before the new one is checked', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const call = jest.fn().mockResolvedValueOnce('0x')
    mockProvider(call.mockReturnValue(new Promise(() => {})))
    const { result, rerender } = renderHook(({ safeTx }) => useGuardPolicyChecks(safeTx, true), {
      initialProps: { safeTx: nativeTransfer() },
    })
    await waitFor(() => expect(result.current.verdict).toEqual({ status: 'allowed' }))

    rerender({ safeTx: nativeTransfer() })

    expect(result.current).toMatchObject({ verdict: undefined, isPending: true })
  })

  it('should, when only the nonce changes, keep the verdict and not ask the guard again', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const call = jest.fn().mockResolvedValue('0x')
    mockProvider(call)
    const first = nativeTransfer()
    const { result, rerender } = renderHook(({ safeTx }) => useGuardPolicyChecks(safeTx, true), {
      initialProps: { safeTx: first },
    })
    await waitFor(() => expect(result.current.verdict).toEqual({ status: 'allowed' }))

    rerender({ safeTx: { ...first, data: { ...first.data, nonce: first.data.nonce + 1 } } as typeof first })
    expect(result.current.isPending).toBe(false)
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)))

    expect(call).toHaveBeenCalledTimes(1)
  })

  it('checks the transaction once a provider that was not ready becomes available', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const safeTx = nativeTransfer()
    jest.spyOn(web3, 'useWeb3ReadOnly').mockReturnValue(undefined)
    const { result, rerender } = renderHook(() => useGuardPolicyChecks(safeTx, true))
    expect(result.current).toEqual(NOTHING_CHECKED)

    mockProvider(jest.fn().mockResolvedValue('0x'))
    rerender()

    await waitFor(() => expect(result.current.verdict).toEqual({ status: 'allowed' }))
  })

  it('never shows the verdict of the previous guard after the guard changes', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const safeTx = nativeTransfer()
    mockProvider(jest.fn().mockResolvedValueOnce('0x').mockRejectedValue(ACCESS_DENIED))
    const shown: (string | undefined)[] = []
    const { result, rerender } = renderHook(() => {
      const check = useGuardPolicyChecks(safeTx, true)
      shown.push(check.verdict?.status)
      return check
    })
    await waitFor(() => expect(result.current.verdict).toEqual({ status: 'allowed' }))

    shown.length = 0
    mockSafe(POLICY_GUARD_DELAY_5MIN_EXPIRY_7D)
    rerender()

    await waitFor(() => expect(result.current.verdict).toMatchObject({ status: 'blocked' }))
    expect(shown).not.toContain('allowed')
  })

  it('checks a large refused batch a few transfers at a time and still names every refused one', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const recipients = Array.from({ length: 25 }, () => fakerChecksummedAddress())
    let running = 0
    let mostRunning = 0
    mockProvider(
      jest.fn(async () => {
        running += 1
        mostRunning = Math.max(mostRunning, running)
        await Promise.resolve()
        running -= 1
        throw ACCESS_DENIED
      }),
    )
    const safeTx = batchTo(recipients)

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() =>
      expect(result.current.verdict).toMatchObject({
        refusedTransfers: recipients.map((recipient) => ({ recipient })),
      }),
    )
    expect(mostRunning).toBe(10)
  })

  it('names the refused transfers of a batch', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const [allowed, blocked] = [fakerChecksummedAddress(), fakerChecksummedAddress()]
    const safeTx = batchTo([allowed, blocked])
    mockProvider(refusingCallsWith([blocked], ACCESS_DENIED))

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() =>
      expect(result.current.verdict).toEqual({
        status: 'blocked',
        refusal: { status: 'no-policy' },
        refusedTransfers: [expect.objectContaining({ recipient: blocked, refusal: { status: 'no-policy' } })],
        uncheckedTransfers: [],
        refusedOtherCalls: [],
      }),
    )
  })

  it('names the refused call of a batch when every transfer is allowed', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const refusedContract = fakerChecksummedAddress()
    const safeTx = batchOf([
      nativeTransferCall(fakerChecksummedAddress()),
      contractCall(refusedContract),
      contractCall(fakerChecksummedAddress()),
    ])
    mockProvider(refusingCallsWith([refusedContract], ACCESS_DENIED))

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() =>
      expect(result.current.verdict).toMatchObject({
        status: 'blocked',
        refusedTransfers: [],
        refusedOtherCalls: [{ call: { to: refusedContract } }],
      }),
    )
  })

  it('names both the refused transfer and the refused other call of a batch', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const [blocked, refusedContract] = [fakerChecksummedAddress(), fakerChecksummedAddress()]
    const safeTx = batchOf([nativeTransferCall(blocked), contractCall(refusedContract)])
    mockProvider(refusingCallsWith([blocked, refusedContract], ACCESS_DENIED))

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() =>
      expect(result.current.verdict).toMatchObject({
        refusedTransfers: [{ recipient: blocked }],
        refusedOtherCalls: [{ call: { to: refusedContract } }],
      }),
    )
  })

  it('asks the guard only once about a refused transaction without transfers', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const safeTx = nativeTransfer({ value: '0', data: '0x12345678' })
    const call = jest.fn().mockRejectedValue(ACCESS_DENIED)
    mockProvider(call)

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() => expect(result.current.verdict).toMatchObject({ status: 'blocked' }))
    expect(call).toHaveBeenCalledTimes(1)
  })

  it('refuses no single transfer when only the gas refund of the transaction is refused', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const refundReceiver = fakerChecksummedAddress()
    const safeTx = nativeTransfer({ gasPrice: '1', refundReceiver })
    mockProvider(refusingCallsWith([refundReceiver], NON_ZERO_GAS_PRICE))

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() =>
      expect(result.current.verdict).toEqual({
        status: 'blocked',
        refusal: { status: 'unsupported', reason: 'NonZeroGasPrice' },
        refusedTransfers: [],
        uncheckedTransfers: [],
        refusedOtherCalls: [],
      }),
    )
  })

  it('keeps the results of the other transfers when the check of one is rate-limited', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const [allowed, blocked, unchecked] = Array.from({ length: 3 }, () => fakerChecksummedAddress())
    const checkOf = (to: string) => encodeGuardCheck({ to, value: '1', data: '0x', operation: 0 })
    const answers: Record<string, () => string> = {
      [checkOf(allowed)]: () => '0x',
      [checkOf(unchecked)]: () => {
        throw RATE_LIMIT
      },
    }
    mockProvider(
      jest.fn(async ({ data }: { data: string }) => {
        const answer = answers[data]
        if (answer) {
          return answer()
        }
        throw ACCESS_DENIED
      }),
    )
    const safeTx = batchTo([allowed, blocked, unchecked])

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() =>
      expect(result.current.verdict).toMatchObject({
        status: 'blocked',
        refusedTransfers: [{ recipient: blocked }],
        uncheckedTransfers: [{ recipient: unchecked }],
      }),
    )
  })

  it('keeps the refusal and logs one error when no transfer can be checked', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const recipients = [fakerChecksummedAddress(), fakerChecksummedAddress()]
    const safeTx = batchTo(recipients)
    mockProvider(jest.fn().mockRejectedValueOnce(ACCESS_DENIED).mockRejectedValue(new Error('network error')))

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() =>
      expect(result.current.verdict).toMatchObject({
        status: 'blocked',
        refusal: { status: 'no-policy' },
        refusedTransfers: [],
        uncheckedTransfers: recipients.map((recipient) => ({ recipient })),
      }),
    )
    expect(logError).toHaveBeenCalledTimes(1)
  })

  it('asks the guard only once about a refused batch without Safe Pro', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const safeTx = batchTo(Array.from({ length: 25 }, () => fakerChecksummedAddress()))
    const call = jest.fn().mockRejectedValue(ACCESS_DENIED)
    mockProvider(call)

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, false))

    await waitFor(() => expect(result.current).toMatchObject({ verdict: { status: 'blocked' }, transfers: [] }))
    expect(call).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['an unreadable revert', { code: 'CALL_EXCEPTION', data: '0xdeadbeef' }],
    ['an RPC failure', new Error('network error')],
  ])('reports a failed check and logs %s with the RPC it came from', async (_label, error) => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const safeTx = nativeTransfer()
    const provider = mockProvider(jest.fn().mockRejectedValue(error))

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() => expect(result.current).toMatchObject({ verdict: { status: 'failed' }, isPending: false }))
    expect(logError).toHaveBeenCalledWith(ErrorCodes._656, error, getRpcErrorContext(provider as never))
  })

  it('should, when the RPC rate-limits the guard check, report a failed check and log nothing', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const safeTx = nativeTransfer()
    mockProvider(jest.fn().mockRejectedValue(RATE_LIMIT))

    const { result } = renderHook(() => useGuardPolicyChecks(safeTx, true))

    await waitFor(() => expect(result.current.verdict).toEqual({ status: 'failed' }))
    expect(logError).not.toHaveBeenCalled()
  })

  it('claims nothing when there is nothing to check', async () => {
    mockSafe(POLICY_GUARD_DELAY_1MIN_EXPIRY_5MIN)
    const call = jest.fn()
    mockProvider(call)

    const { result } = renderHook(() => useGuardPolicyChecks(undefined, true))

    await waitFor(() => expect(result.current).toEqual(NOTHING_CHECKED))
    expect(call).not.toHaveBeenCalled()
  })
})
