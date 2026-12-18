import { Interface, getAddress } from 'ethers'
import { OperationType } from '@safe-global/types-kit'
import { encodeMultiSendData } from '@safe-global/protocol-kit'
import type { BaseTransaction } from '@safe-global/safe-apps-sdk'
import { getSimulationPayload } from './simulation'

const EXEC_TRANSACTION = new Interface([
  'function execTransaction(address to, uint256 value, bytes data, uint8 operation, uint256 safeTxGas, uint256 baseGas, uint256 gasPrice, address gasToken, address refundReceiver, bytes signatures)',
])
const MULTI_SEND = new Interface(['function multiSend(bytes transactions)'])

const randomHex = (byteCount: number): string =>
  `0x${Array.from({ length: byteCount }, () =>
    Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0'),
  ).join('')}`

const randomAddress = (): string => getAddress(randomHex(20))

const buildCall = (): BaseTransaction => ({
  to: randomAddress(),
  value: BigInt(randomHex(2)).toString(),
  data: randomHex(36),
})

const buildParams = (transactions: BaseTransaction[], multiSendCallOnlyAddress?: string) => ({
  safeAddress: randomAddress(),
  executionOwner: randomAddress(),
  chainId: '11155111',
  gasLimit: 30_000_000,
  transactions,
  multiSendCallOnlyAddress,
})

const decodeSafeTransaction = (input: string) => {
  const [to, value, data, operation] = EXEC_TRANSACTION.decodeFunctionData('execTransaction', input)
  return { to: String(to).toLowerCase(), value: value.toString(), data, operation: Number(operation) }
}

describe('getSimulationPayload', () => {
  it('executes a batch as a DELEGATECALL of the given MultiSendCallOnly with the multiSend data of protocol-kit', () => {
    const calls = [buildCall(), buildCall()]
    const multiSendCallOnlyAddress = randomAddress()

    const payload = getSimulationPayload(buildParams(calls, multiSendCallOnlyAddress))

    expect(decodeSafeTransaction(payload.input)).toEqual({
      to: multiSendCallOnlyAddress.toLowerCase(),
      value: '0',
      operation: OperationType.DelegateCall,
      data: MULTI_SEND.encodeFunctionData('multiSend', [
        encodeMultiSendData(calls.map((call) => ({ ...call, operation: OperationType.Call }))),
      ]),
    })
  })

  it('executes a single call directly on its target', () => {
    const call = buildCall()

    const payload = getSimulationPayload(buildParams([call]))

    expect(decodeSafeTransaction(payload.input)).toEqual({
      to: call.to.toLowerCase(),
      value: call.value,
      data: call.data,
      operation: OperationType.Call,
    })
  })

  it('refuses to encode a batch without a MultiSendCallOnly address', () => {
    const calls = [buildCall(), buildCall()]

    expect(() => getSimulationPayload(buildParams(calls))).toThrow('MultiSendCallOnly')
  })
})
