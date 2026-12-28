import { faker } from '@faker-js/faker'
import { Interface } from 'ethers'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import type {
  MultisigExecutionDetails,
  QueuedItemPage,
  Transaction,
  TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { multisigTransactionBuilder, queuedTransactionItem } from '@/tests/builders/queuedTransaction'
import {
  moduleExecutionDetailsBuilder,
  multisigExecutionDetailsBuilder,
  transactionDataBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import {
  createApplyConfigurationTx,
  createInvalidateRootTx,
  createFirstSetupTxs,
  createRemoveGuardTxs,
  createRequestConfigurationTx,
  createSetFallbackHandlerTx,
  createSetGuardTx,
  createSetModuleGuardTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { getGuardCallCandidates, toQueuedGuardTransaction } from '../queuedGuardTransactions'

const CHAIN_ID = '11155111'
const MULTI_SEND_CALL_ONLY =
  getMultiSendCallOnlyDeployment({ version: '1.4.1', network: CHAIN_ID })?.networkAddresses[CHAIN_ID] ?? ''

const multiSendInterface = new Interface(['function multiSend(bytes transactions)'])

const configurationsOf = (): PolicyConfiguration[] => [
  {
    target: fakerChecksummedAddress(),
    selector: '0xa9059cbb',
    operation: OperationType.Call,
    policy: fakerChecksummedAddress(),
    data: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  },
]

const customTx = (to: string, methodName: string | null = null): Transaction =>
  multisigTransactionBuilder()
    .with({
      txInfo: { type: 'Custom', to: { value: to }, dataSize: '68', value: '0', isCancellation: false, methodName },
    })
    .build()

const settingsChange = (method: string): Transaction =>
  multisigTransactionBuilder()
    .with({
      txInfo: {
        type: 'SettingsChange',
        dataDecoded: { method, parameters: null },
        settingsInfo: { type: 'DELETE_GUARD', guard: null },
      },
    })
    .build()

const pageOf = (results: QueuedItemPage['results']): QueuedItemPage => ({ results })

const batchOf = (to: string, calls: MetaTransactionData[]): MetaTransactionData => ({
  to,
  value: '0',
  data: multiSendInterface.encodeFunctionData('multiSend', [
    encodeMultiSendData(calls.map((call) => ({ ...call, operation: OperationType.Call }))),
  ]),
  operation: OperationType.DelegateCall,
})

const queuedDetailsOf = (
  call: MetaTransactionData,
  execution: Partial<MultisigExecutionDetails> = {},
  safeAddress = fakerChecksummedAddress(),
): TransactionDetails =>
  transactionDetailsBuilder()
    .with({
      safeAddress,
      txData: transactionDataBuilder()
        .with({ to: { value: call.to }, hexData: call.data, operation: call.operation ?? OperationType.Call })
        .build(),
      detailedExecutionInfo: multisigExecutionDetailsBuilder().with(execution).build(),
    })
    .build()

describe('getGuardCallCandidates', () => {
  it('should keep a queued call to the guard', () => {
    const guardAddress = fakerChecksummedAddress()
    const callToGuard = customTx(guardAddress, 'applyConfiguration')

    const candidates = getGuardCallCandidates(pageOf([queuedTransactionItem(callToGuard)]), guardAddress)

    expect(candidates).toEqual([callToGuard])
  })

  it('should keep a queued call to the guard, when its address is written in another letter case', () => {
    const guardAddress = fakerChecksummedAddress()
    const callToGuard = customTx(guardAddress.toLowerCase())

    const candidates = getGuardCallCandidates(pageOf([queuedTransactionItem(callToGuard)]), guardAddress)

    expect(candidates).toEqual([callToGuard])
  })

  it('should keep a queued batch, which can carry a call to the guard', () => {
    const batch = customTx(MULTI_SEND_CALL_ONLY, 'multiSend')

    const candidates = getGuardCallCandidates(pageOf([queuedTransactionItem(batch)]), fakerChecksummedAddress())

    expect(candidates).toEqual([batch])
  })

  it.each(['setGuard', 'setModuleGuard'])('should keep a queued %s of the Safe', (method) => {
    const guardSetter = settingsChange(method)

    const candidates = getGuardCallCandidates(pageOf([queuedTransactionItem(guardSetter)]), fakerChecksummedAddress())

    expect(candidates).toEqual([guardSetter])
  })

  it('should drop a queued change of another setting of the Safe', () => {
    const ownerChange = settingsChange('addOwnerWithThreshold')

    const candidates = getGuardCallCandidates(pageOf([queuedTransactionItem(ownerChange)]), fakerChecksummedAddress())

    expect(candidates).toEqual([])
  })

  it('should drop a queued call to another contract', () => {
    const callElsewhere = customTx(fakerChecksummedAddress(), 'applyConfiguration')

    const candidates = getGuardCallCandidates(pageOf([queuedTransactionItem(callElsewhere)]), fakerChecksummedAddress())

    expect(candidates).toEqual([])
  })

  it('should drop a queued transaction that is no contract call, even when it goes to the guard', () => {
    const guardAddress = fakerChecksummedAddress()
    const transfer = multisigTransactionBuilder()
      .with({
        txInfo: {
          type: 'Transfer',
          sender: { value: fakerChecksummedAddress() },
          recipient: { value: guardAddress },
          direction: 'OUTGOING',
          transferInfo: { type: 'NATIVE_COIN', value: '1' },
        },
      })
      .build()

    const candidates = getGuardCallCandidates(pageOf([queuedTransactionItem(transfer)]), guardAddress)

    expect(candidates).toEqual([])
  })

  it('should skip the labels and conflict headers of the queue', () => {
    const guardAddress = fakerChecksummedAddress()
    const callToGuard = customTx(guardAddress)
    const page = pageOf([
      { type: 'LABEL', label: 'Next' },
      { type: 'CONFLICT_HEADER', nonce: 7 },
      queuedTransactionItem(callToGuard, 'HasNext'),
    ])

    const candidates = getGuardCallCandidates(page, guardAddress)

    expect(candidates).toEqual([callToGuard])
  })

  it('should, while the queue has not loaded, return no candidate', () => {
    expect(getGuardCallCandidates(undefined, fakerChecksummedAddress())).toEqual([])
  })
})

describe('toQueuedGuardTransaction', () => {
  it('should, when the transaction applies rules on the guard, return the root it applies and what the reject flow needs of it', () => {
    const guardAddress = fakerChecksummedAddress()
    const configurations = configurationsOf()
    const proposer = fakerChecksummedAddress()
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const nonce = faker.number.int({ min: 1, max: 500 })
    const details = queuedDetailsOf(createApplyConfigurationTx(guardAddress, configurations), {
      safeTxHash,
      nonce,
      proposer: { value: proposer },
    })

    expect(toQueuedGuardTransaction({ chainId: CHAIN_ID, guardAddress }, details)).toEqual({
      safeTxHash,
      nonce,
      proposer,
      appliedRoots: [getConfigurationRoot(configurations)],
      setsGuard: false,
    })
  })

  it.each([
    ['requests', createRequestConfigurationTx],
    ['cancels', createInvalidateRootTx],
  ])('should, when the transaction %s a change on the guard, return it with no applied root', (_, createTx) => {
    const guardAddress = fakerChecksummedAddress()
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const details = queuedDetailsOf(createTx(guardAddress, getConfigurationRoot(configurationsOf())), { safeTxHash })

    expect(toQueuedGuardTransaction({ chainId: CHAIN_ID, guardAddress }, details)).toEqual(
      expect.objectContaining({ safeTxHash, appliedRoots: [] }),
    )
  })

  it('should, when a proposer of the Safe proposed the transaction, give that proposer rather than the owner it acts for', () => {
    const guardAddress = fakerChecksummedAddress()
    const delegate = fakerChecksummedAddress()
    const details = queuedDetailsOf(createApplyConfigurationTx(guardAddress, configurationsOf()), {
      proposer: { value: fakerChecksummedAddress() },
      proposedByDelegate: { value: delegate },
    })

    expect(toQueuedGuardTransaction({ chainId: CHAIN_ID, guardAddress }, details)).toEqual(
      expect.objectContaining({ proposer: delegate }),
    )
  })

  it('should, when the proposer is not known, leave it out', () => {
    const guardAddress = fakerChecksummedAddress()
    const details = queuedDetailsOf(createApplyConfigurationTx(guardAddress, configurationsOf()), { proposer: null })

    const queued = toQueuedGuardTransaction({ chainId: CHAIN_ID, guardAddress }, details)

    expect(queued).toBeDefined()
    expect(queued).not.toHaveProperty('proposer')
  })

  it('should, when the call sits in a batch to an official MultiSendCallOnly, find it', () => {
    const guardAddress = fakerChecksummedAddress()
    const configurations = configurationsOf()
    const batch = batchOf(MULTI_SEND_CALL_ONLY, [
      { to: fakerChecksummedAddress(), value: '0', data: '0x' },
      createApplyConfigurationTx(guardAddress, configurations),
    ])

    expect(toQueuedGuardTransaction({ chainId: CHAIN_ID, guardAddress }, queuedDetailsOf(batch))).toEqual(
      expect.objectContaining({ appliedRoots: [getConfigurationRoot(configurations)] }),
    )
  })

  describe('of a transaction that sets a guard of the Safe', () => {
    const safeAddress = fakerChecksummedAddress()
    const guardAddress = fakerChecksummedAddress()

    const guardSetters: Array<[string, MetaTransactionData]> = [
      ['removes the guard', createSetGuardTx(safeAddress, ZERO_ADDRESS)],
      ['replaces the guard with another one', createSetGuardTx(safeAddress, fakerChecksummedAddress())],
      ['sets the policy guard', createSetGuardTx(safeAddress, guardAddress)],
      ['removes the module guard', createSetModuleGuardTx(safeAddress, ZERO_ADDRESS)],
    ]
    const findGuardSetter = (call: MetaTransactionData) =>
      toQueuedGuardTransaction({ chainId: CHAIN_ID, guardAddress }, queuedDetailsOf(call, {}, safeAddress))

    it.each(guardSetters)('should, when it %s, find it', (_, call) => {
      expect(findGuardSetter(call)).toEqual(expect.objectContaining({ appliedRoots: [], setsGuard: true }))
    })

    it.each(guardSetters)('should, when it %s in a batch, find it', (_, call) => {
      const batch = batchOf(MULTI_SEND_CALL_ONLY, [{ to: fakerChecksummedAddress(), value: '0', data: '0x' }, call])

      expect(findGuardSetter(batch)).toEqual(expect.objectContaining({ appliedRoots: [], setsGuard: true }))
    })

    it.each([
      ['guard removal', createRemoveGuardTxs(safeAddress, fakerChecksummedAddress())],
      ['first setup', createFirstSetupTxs({ safeAddress, guardAddress, configurations: configurationsOf() })],
    ])('should find the %s that our own flow creates', (_, calls) => {
      expect(findGuardSetter(batchOf(MULTI_SEND_CALL_ONLY, calls))).toEqual(
        expect.objectContaining({ setsGuard: true }),
      )
    })

    it.each([
      ['sets the fallback handler of the Safe', createSetFallbackHandlerTx(safeAddress, fakerChecksummedAddress())],
      ['sets the guard of another Safe', createSetGuardTx(fakerChecksummedAddress(), guardAddress)],
    ])('should, when it only %s, find nothing', (_, call) => {
      expect(findGuardSetter(call)).toBeUndefined()
    })
  })

  it('should, when the batch goes to a contract that is no official MultiSendCallOnly, find nothing', () => {
    const guardAddress = fakerChecksummedAddress()
    const batch = batchOf(fakerChecksummedAddress(), [createApplyConfigurationTx(guardAddress, configurationsOf())])

    expect(toQueuedGuardTransaction({ chainId: CHAIN_ID, guardAddress }, queuedDetailsOf(batch))).toBeUndefined()
  })

  it('should, when the call goes to another contract than the guard, find nothing', () => {
    const details = queuedDetailsOf(createApplyConfigurationTx(fakerChecksummedAddress(), configurationsOf()))

    expect(
      toQueuedGuardTransaction({ chainId: CHAIN_ID, guardAddress: fakerChecksummedAddress() }, details),
    ).toBeUndefined()
  })

  it('should, when the guard is called by a delegate call, find nothing', () => {
    const guardAddress = fakerChecksummedAddress()
    const details = queuedDetailsOf({
      ...createApplyConfigurationTx(guardAddress, configurationsOf()),
      operation: OperationType.DelegateCall,
    })

    expect(toQueuedGuardTransaction({ chainId: CHAIN_ID, guardAddress }, details)).toBeUndefined()
  })

  it('should, when the guard is called for something else than a change, find nothing', () => {
    const guardAddress = fakerChecksummedAddress()
    const details = queuedDetailsOf({
      to: guardAddress,
      value: '0',
      data: faker.string.hexadecimal({ length: 8, casing: 'lower' }),
    })

    expect(toQueuedGuardTransaction({ chainId: CHAIN_ID, guardAddress }, details)).toBeUndefined()
  })

  it('should, when the details carry no transaction data, find nothing', () => {
    const details = transactionDetailsBuilder().with({ txData: null }).build()

    expect(
      toQueuedGuardTransaction({ chainId: CHAIN_ID, guardAddress: fakerChecksummedAddress() }, details),
    ).toBeUndefined()
  })

  it('should, when a module executed the call, find nothing', () => {
    const guardAddress = fakerChecksummedAddress()
    const details: TransactionDetails = {
      ...queuedDetailsOf(createApplyConfigurationTx(guardAddress, configurationsOf())),
      detailedExecutionInfo: moduleExecutionDetailsBuilder().build(),
    }

    expect(toQueuedGuardTransaction({ chainId: CHAIN_ID, guardAddress }, details)).toBeUndefined()
  })
})
