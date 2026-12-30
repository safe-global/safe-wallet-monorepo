import { faker } from '@faker-js/faker'
import { Interface } from 'ethers'
import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import { OperationType, type MetaTransactionData, type SafeTransactionData } from '@safe-global/types-kit'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { isApproval, toGuardedTransaction } from '../toGuardedTransaction'

const CHAIN_ID = '11155111'
const MULTI_SEND =
  getMultiSendCallOnlyDeployment({ version: '1.4.1', network: CHAIN_ID })?.networkAddresses[CHAIN_ID] ?? ''

const tokenInterface = new Interface([
  'function transfer(address to, uint256 amount)',
  'function transferFrom(address from, address to, uint256 amount)',
  'function safeTransferFrom(address from, address to, uint256 tokenId)',
  'function safeTransferFrom(address from, address to, uint256 tokenId, bytes data)',
  'function approve(address spender, uint256 amount)',
])
const multiSendInterface = new Interface(['function multiSend(bytes transactions)'])

const tokenCall = (method: string, args: unknown[]): MetaTransactionData => ({
  to: fakerChecksummedAddress(),
  value: '0',
  data: tokenInterface.encodeFunctionData(method, args),
  operation: OperationType.Call,
})

const nativeTransfer = (to: string, value: string): MetaTransactionData => ({
  to,
  value,
  data: '0x',
  operation: OperationType.Call,
})

const batchOf = (calls: MetaTransactionData[]): MetaTransactionData => ({
  to: MULTI_SEND,
  value: '0',
  data: multiSendInterface.encodeFunctionData('multiSend', [encodeMultiSendData(calls)]),
  operation: OperationType.DelegateCall,
})

const guarded = (data: Partial<SafeTransactionData>) =>
  toGuardedTransaction(
    CHAIN_ID,
    safeTxBuilder()
      .with({ data: safeTxDataBuilder().with(data).build() })
      .build(),
  )

describe('toGuardedTransaction', () => {
  it('keeps the gas fields, so the guard sees the values it will see at execution', () => {
    const gas = {
      safeTxGas: '50000',
      baseGas: '1',
      gasPrice: '2',
      gasToken: fakerChecksummedAddress(),
      refundReceiver: fakerChecksummedAddress(),
    }

    expect(guarded(gas).call).toMatchObject(gas)
  })

  it('keeps a batch as the one delegatecall the guard sees', () => {
    const batch = batchOf([nativeTransfer(fakerChecksummedAddress(), '1')])

    expect(guarded(batch).call).toMatchObject(batch)
  })

  it('finds the recipient of a native transfer', () => {
    const recipient = fakerChecksummedAddress()

    expect(guarded(nativeTransfer(recipient, '1')).transfers).toEqual([
      expect.objectContaining({ recipient, method: 'native' }),
    ])
  })

  it.each([
    ['transfer', 'transfer', (to: string) => [to, 1]],
    ['transferFrom', 'transferFrom', (to: string) => [fakerChecksummedAddress(), to, 1]],
    [
      'safeTransferFrom(address,address,uint256)',
      'safeTransferFrom',
      (to: string) => [fakerChecksummedAddress(), to, 1],
    ],
    [
      'safeTransferFrom(address,address,uint256,bytes)',
      'safeTransferFrom',
      (to: string) => [fakerChecksummedAddress(), to, 1, '0x'],
    ],
  ])('finds the recipient of %s', (signature, method, argsFor) => {
    const recipient = fakerChecksummedAddress()

    expect(guarded(tokenCall(signature, argsFor(recipient))).transfers).toEqual([
      expect.objectContaining({ recipient, method }),
    ])
  })

  it('finds only the transfers of a batch', () => {
    const recipients = [fakerChecksummedAddress(), fakerChecksummedAddress()]
    const batch = batchOf([
      nativeTransfer(recipients[0], '1'),
      tokenCall('approve', [fakerChecksummedAddress(), 1]),
      tokenCall('transfer', [recipients[1], 1]),
    ])

    expect(guarded(batch).transfers.map(({ recipient }) => recipient)).toEqual(recipients)
  })

  it('keeps the calls of a batch that are not a transfer', () => {
    const approval = tokenCall('approve', [fakerChecksummedAddress(), 1])
    const batch = batchOf([nativeTransfer(fakerChecksummedAddress(), '1'), approval])

    expect(guarded(batch).otherCalls).toEqual([{ call: expect.objectContaining({ data: approval.data }) }])
  })

  it.each<[string, MetaTransactionData, boolean]>([
    ['an approval', tokenCall('approve', [fakerChecksummedAddress(), 1]), true],
    ['a transfer', tokenCall('transfer', [fakerChecksummedAddress(), 1]), false],
  ])('tells whether %s is an approval', (_label, call, expected) => {
    expect(isApproval({ call: { ...call, operation: OperationType.Call } })).toBe(expected)
  })

  it.each<[string, MetaTransactionData]>([
    ['an approval', tokenCall('approve', [fakerChecksummedAddress(), 1])],
    ['an on-chain rejection, which sends nothing', nativeTransfer(fakerChecksummedAddress(), '0')],
    ['an unknown contract call', { ...nativeTransfer(fakerChecksummedAddress(), '1'), data: '0x12345678' }],
    ['truncated transfer calldata', { ...nativeTransfer(fakerChecksummedAddress(), '0'), data: '0xa9059cbb' }],
    [
      'a delegatecall that carries transfer calldata',
      { ...tokenCall('transfer', [fakerChecksummedAddress(), 1]), operation: OperationType.DelegateCall },
    ],
  ])('finds no transfer in %s', (_label, call) => {
    expect(guarded({ ...call, nonce: faker.number.int(100) }).transfers).toEqual([])
  })
})
