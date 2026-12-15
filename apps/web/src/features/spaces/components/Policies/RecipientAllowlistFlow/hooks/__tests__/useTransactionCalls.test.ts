import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import { OperationType, type MetaTransactionData, type SafeTransaction } from '@safe-global/types-kit'
import { Interface } from 'ethers'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { mockChainId } from '@/tests/mocks/hooks'
import { fakerChecksummedAddress, renderHook } from '@/tests/test-utils'
import { useTransactionCalls } from '../useTransactionCalls'

jest.mock('@/hooks/useChainId')

const CHAIN_ID = '11155111'
const MULTI_SEND_CALL_ONLY =
  getMultiSendCallOnlyDeployment({ version: '1.4.1', network: CHAIN_ID })?.networkAddresses[CHAIN_ID] ?? ''

const callTo = (to: string): MetaTransactionData => ({ to, value: '0', data: '0x1234', operation: OperationType.Call })

const safeTxOf = (call: MetaTransactionData): SafeTransaction =>
  safeTxBuilder()
    .with({
      data: safeTxDataBuilder()
        .with({ to: call.to, value: call.value, data: call.data, operation: call.operation })
        .build(),
    })
    .build()

const batchOf = (calls: MetaTransactionData[]): SafeTransaction =>
  safeTxOf({
    to: MULTI_SEND_CALL_ONLY,
    value: '0',
    data: new Interface(['function multiSend(bytes transactions)']).encodeFunctionData('multiSend', [
      encodeMultiSendData(calls),
    ]),
    operation: OperationType.DelegateCall,
  })

describe('useTransactionCalls', () => {
  it('returns each call of a batch sent to the official MultiSendCallOnly of the current chain', () => {
    mockChainId(CHAIN_ID)
    const first = fakerChecksummedAddress()
    const second = fakerChecksummedAddress()

    const { result } = renderHook(() => useTransactionCalls(batchOf([callTo(first), callTo(second)])))

    expect(result.current?.map(({ to }) => to)).toEqual([first, second])
  })

  it('returns the transaction as its only call when it is not a batch', () => {
    mockChainId(CHAIN_ID)
    const call = callTo(fakerChecksummedAddress())

    const { result } = renderHook(() => useTransactionCalls(safeTxOf(call)))

    expect(result.current).toEqual([call])
  })

  it('returns undefined while the transaction is not built', () => {
    mockChainId(CHAIN_ID)

    const { result } = renderHook(() => useTransactionCalls(undefined))

    expect(result.current).toBeUndefined()
  })

  it('returns undefined while the chain is not known', () => {
    mockChainId('')

    const { result } = renderHook(() => useTransactionCalls(safeTxOf(callTo(fakerChecksummedAddress()))))

    expect(result.current).toBeUndefined()
  })
})
