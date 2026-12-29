import { faker } from '@faker-js/faker'
import { Interface } from 'ethers'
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
  createRequestConfigurationTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { getApplyCandidates, toQueuedApply } from '../queuedApply'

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
): TransactionDetails =>
  transactionDetailsBuilder()
    .with({
      txData: transactionDataBuilder()
        .with({ to: { value: call.to }, hexData: call.data, operation: call.operation ?? OperationType.Call })
        .build(),
      detailedExecutionInfo: multisigExecutionDetailsBuilder().with(execution).build(),
    })
    .build()

describe('getApplyCandidates', () => {
  it('should keep a queued call to the guard', () => {
    const guardAddress = fakerChecksummedAddress()
    const callToGuard = customTx(guardAddress, 'applyConfiguration')

    const candidates = getApplyCandidates(pageOf([queuedTransactionItem(callToGuard)]), guardAddress)

    expect(candidates).toEqual([callToGuard])
  })

  it('should keep a queued call to the guard, when its address is written in another letter case', () => {
    const guardAddress = fakerChecksummedAddress()
    const callToGuard = customTx(guardAddress.toLowerCase())

    const candidates = getApplyCandidates(pageOf([queuedTransactionItem(callToGuard)]), guardAddress)

    expect(candidates).toEqual([callToGuard])
  })

  it('should keep a queued batch, which can carry a call to the guard', () => {
    const batch = customTx(MULTI_SEND_CALL_ONLY, 'multiSend')

    const candidates = getApplyCandidates(pageOf([queuedTransactionItem(batch)]), fakerChecksummedAddress())

    expect(candidates).toEqual([batch])
  })

  it('should drop a queued call to another contract', () => {
    const callElsewhere = customTx(fakerChecksummedAddress(), 'applyConfiguration')

    const candidates = getApplyCandidates(pageOf([queuedTransactionItem(callElsewhere)]), fakerChecksummedAddress())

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

    const candidates = getApplyCandidates(pageOf([queuedTransactionItem(transfer)]), guardAddress)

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

    const candidates = getApplyCandidates(page, guardAddress)

    expect(candidates).toEqual([callToGuard])
  })

  it('should, while the queue has not loaded, return no candidate', () => {
    expect(getApplyCandidates(undefined, fakerChecksummedAddress())).toEqual([])
  })
})

describe('toQueuedApply', () => {
  it('should, when the transaction applies rules to the guard that hash to the root, return what the reject flow needs of it', () => {
    const guardAddress = fakerChecksummedAddress()
    const configurations = configurationsOf()
    const proposer = fakerChecksummedAddress()
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const details = queuedDetailsOf(createApplyConfigurationTx(guardAddress, configurations), {
      safeTxHash,
      nonce: 58,
      proposer: { value: proposer },
    })

    const apply = toQueuedApply(
      { chainId: CHAIN_ID, guardAddress, roots: [getConfigurationRoot(configurations)] },
      details,
    )

    expect(apply).toEqual({ safeTxHash, nonce: 58, proposer })
  })

  it('should, when a proposer of the Safe proposed the apply, give that proposer rather than the owner it acts for', () => {
    const guardAddress = fakerChecksummedAddress()
    const configurations = configurationsOf()
    const delegate = fakerChecksummedAddress()
    const details = queuedDetailsOf(createApplyConfigurationTx(guardAddress, configurations), {
      proposer: { value: fakerChecksummedAddress() },
      proposedByDelegate: { value: delegate },
    })

    const apply = toQueuedApply(
      { chainId: CHAIN_ID, guardAddress, roots: [getConfigurationRoot(configurations)] },
      details,
    )

    expect(apply).toEqual(expect.objectContaining({ proposer: delegate }))
  })

  it('should, when the proposer of the apply is not known, leave it out', () => {
    const guardAddress = fakerChecksummedAddress()
    const configurations = configurationsOf()
    const details = queuedDetailsOf(createApplyConfigurationTx(guardAddress, configurations), { proposer: null })

    const apply = toQueuedApply(
      { chainId: CHAIN_ID, guardAddress, roots: [getConfigurationRoot(configurations)] },
      details,
    )

    expect(apply).toBeDefined()
    expect(apply).not.toHaveProperty('proposer')
  })

  it('should, when the root is written in upper case, still find the apply', () => {
    const guardAddress = fakerChecksummedAddress()
    const configurations = configurationsOf()
    const root = getConfigurationRoot(configurations).toUpperCase().replace('0X', '0x')
    const details = queuedDetailsOf(createApplyConfigurationTx(guardAddress, configurations))

    expect(toQueuedApply({ chainId: CHAIN_ID, guardAddress, roots: [root] }, details)).toBeDefined()
  })

  it('should, when several roots are asked for, find the apply of any of them', () => {
    const guardAddress = fakerChecksummedAddress()
    const configurations = configurationsOf()
    const roots = [getConfigurationRoot(configurationsOf()), getConfigurationRoot(configurations)]
    const details = queuedDetailsOf(createApplyConfigurationTx(guardAddress, configurations))

    expect(toQueuedApply({ chainId: CHAIN_ID, guardAddress, roots }, details)).toBeDefined()
  })

  it('should, when the apply sits in a batch to an official MultiSendCallOnly, find it', () => {
    const guardAddress = fakerChecksummedAddress()
    const configurations = configurationsOf()
    const batch = batchOf(MULTI_SEND_CALL_ONLY, [
      { to: fakerChecksummedAddress(), value: '0', data: '0x' },
      createApplyConfigurationTx(guardAddress, configurations),
    ])
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const details = queuedDetailsOf(batch, { safeTxHash, nonce: 12, proposer: null })

    const apply = toQueuedApply(
      { chainId: CHAIN_ID, guardAddress, roots: [getConfigurationRoot(configurations)] },
      details,
    )

    expect(apply).toEqual({ safeTxHash, nonce: 12 })
  })

  it('should, when the batch goes to a contract that is no official MultiSendCallOnly, find no apply', () => {
    const guardAddress = fakerChecksummedAddress()
    const configurations = configurationsOf()
    const batch = batchOf(fakerChecksummedAddress(), [createApplyConfigurationTx(guardAddress, configurations)])

    const apply = toQueuedApply(
      { chainId: CHAIN_ID, guardAddress, roots: [getConfigurationRoot(configurations)] },
      queuedDetailsOf(batch),
    )

    expect(apply).toBeUndefined()
  })

  it('should, when the transaction applies rules that hash to another root, find no apply', () => {
    const guardAddress = fakerChecksummedAddress()
    const details = queuedDetailsOf(createApplyConfigurationTx(guardAddress, configurationsOf()))

    const apply = toQueuedApply(
      { chainId: CHAIN_ID, guardAddress, roots: [getConfigurationRoot(configurationsOf())] },
      details,
    )

    expect(apply).toBeUndefined()
  })

  it('should, when the rules are applied to another contract than the guard, find no apply', () => {
    const configurations = configurationsOf()
    const details = queuedDetailsOf(createApplyConfigurationTx(fakerChecksummedAddress(), configurations))

    const apply = toQueuedApply(
      { chainId: CHAIN_ID, guardAddress: fakerChecksummedAddress(), roots: [getConfigurationRoot(configurations)] },
      details,
    )

    expect(apply).toBeUndefined()
  })

  it('should, when the guard is called by a delegate call, find no apply', () => {
    const guardAddress = fakerChecksummedAddress()
    const configurations = configurationsOf()
    const details = queuedDetailsOf({
      ...createApplyConfigurationTx(guardAddress, configurations),
      operation: OperationType.DelegateCall,
    })

    const apply = toQueuedApply(
      { chainId: CHAIN_ID, guardAddress, roots: [getConfigurationRoot(configurations)] },
      details,
    )

    expect(apply).toBeUndefined()
  })

  it.each([
    ['requests', createRequestConfigurationTx],
    ['invalidates', createInvalidateRootTx],
  ])('should, when the transaction %s the root instead of applying it, find no apply', (_, createTx) => {
    const guardAddress = fakerChecksummedAddress()
    const root = getConfigurationRoot(configurationsOf())

    const apply = toQueuedApply(
      { chainId: CHAIN_ID, guardAddress, roots: [root] },
      queuedDetailsOf(createTx(guardAddress, root)),
    )

    expect(apply).toBeUndefined()
  })

  it('should, when the details carry no transaction data, find no apply', () => {
    const guardAddress = fakerChecksummedAddress()
    const details = transactionDetailsBuilder().with({ txData: null }).build()

    const apply = toQueuedApply(
      { chainId: CHAIN_ID, guardAddress, roots: [getConfigurationRoot(configurationsOf())] },
      details,
    )

    expect(apply).toBeUndefined()
  })

  it('should, when a module executed the apply, find no queued apply', () => {
    const guardAddress = fakerChecksummedAddress()
    const configurations = configurationsOf()
    const details: TransactionDetails = {
      ...queuedDetailsOf(createApplyConfigurationTx(guardAddress, configurations)),
      detailedExecutionInfo: moduleExecutionDetailsBuilder().build(),
    }

    const apply = toQueuedApply(
      { chainId: CHAIN_ID, guardAddress, roots: [getConfigurationRoot(configurations)] },
      details,
    )

    expect(apply).toBeUndefined()
  })
})
