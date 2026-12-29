import { faker } from '@faker-js/faker'
import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import { Interface } from 'ethers'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import { toMetaTransactionData, toTransactionCalls } from '../transactionCalls'

const CHAIN_ID = '11155111'
const MULTI_SEND =
  getMultiSendCallOnlyDeployment({ version: '1.4.1', network: CHAIN_ID })?.networkAddresses[CHAIN_ID] ?? ''

const multiSendInterface = new Interface(['function multiSend(bytes transactions)'])

const batchOf = (to: string, data: string): MetaTransactionData => ({
  to,
  value: '0',
  data,
  operation: OperationType.DelegateCall,
})

const multiSendData = () =>
  multiSendInterface.encodeFunctionData('multiSend', [
    encodeMultiSendData(
      [fakerChecksummedAddress(), fakerChecksummedAddress()].map((to) => ({
        to,
        value: '0',
        data: faker.string.hexadecimal({ length: 8, casing: 'lower' }),
        operation: OperationType.Call,
      })),
    ),
  ])

describe('toTransactionCalls', () => {
  it('should, when a batch to an official MultiSendCallOnly carries a truncated payload, return the batch as one call', () => {
    const data = multiSendData()
    const batch = batchOf(MULTI_SEND, data.slice(0, data.length - 40))

    expect(toTransactionCalls(CHAIN_ID, batch)).toEqual([batch])
  })

  it('should, when a batch goes to a contract that is not an official MultiSendCallOnly, return it as one call', () => {
    const batch = batchOf(fakerChecksummedAddress(), multiSendData())

    expect(toTransactionCalls(CHAIN_ID, batch)).toEqual([batch])
  })
})

describe('toMetaTransactionData', () => {
  it('maps the target, value, calldata and operation of a transaction from CGW', () => {
    const to = fakerChecksummedAddress()

    const transaction = toMetaTransactionData({ to: { value: to }, value: '7', hexData: '0x1234', operation: 1 })

    expect(transaction).toEqual({ to, value: '7', data: '0x1234', operation: 1 })
  })

  it('uses a zero value and empty calldata when CGW serves neither', () => {
    const to = fakerChecksummedAddress()

    const transaction = toMetaTransactionData({ to: { value: to }, value: null, hexData: null, operation: 0 })

    expect(transaction).toEqual({ to, value: '0', data: '0x', operation: 0 })
  })
})
