import { multiSendBatchOf } from '@/tests/builders/multiSend'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import { mockChainId } from '@/tests/mocks/hooks'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { useTransactionCalls } from '../useTransactionCalls'

jest.mock('@/hooks/useChainId')

const CHAIN_ID = '11155111'

const callTo = (to: string): MetaTransactionData => ({ to, value: '0', data: '0x1234', operation: OperationType.Call })

describe('useTransactionCalls', () => {
  it('returns each call of a batch sent to the official MultiSendCallOnly of the current chain', () => {
    mockChainId(CHAIN_ID)
    const first = fakerChecksummedAddress()
    const second = fakerChecksummedAddress()

    const { result } = renderHook(() =>
      useTransactionCalls(multiSendBatchOf(CHAIN_ID, [callTo(first), callTo(second)])),
    )

    expect(result.current?.map(({ to }) => to)).toEqual([first, second])
  })

  it('returns the transaction as its only call when it is not a batch', () => {
    mockChainId(CHAIN_ID)
    const call = callTo(fakerChecksummedAddress())

    const { result } = renderHook(() => useTransactionCalls(call))

    expect(result.current).toEqual([call])
  })

  it('returns undefined while the transaction is not built', () => {
    mockChainId(CHAIN_ID)

    const { result } = renderHook(() => useTransactionCalls(undefined))

    expect(result.current).toBeUndefined()
  })

  it('returns undefined while the chain is not known', () => {
    mockChainId('')

    const { result } = renderHook(() => useTransactionCalls(callTo(fakerChecksummedAddress())))

    expect(result.current).toBeUndefined()
  })
})
