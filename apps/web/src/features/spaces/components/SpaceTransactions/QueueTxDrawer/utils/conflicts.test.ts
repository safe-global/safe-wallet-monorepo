import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { multisigExecutionInfoBuilder } from '@/tests/builders/queuedTransaction'
import {
  multisigExecutionDetailsBuilder,
  transactionDataBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import { WARNING_LABELS } from '../../utils'
import type { QueueTxEntry } from '../types'
import { getAlerts, getConflicts, getFlags, getMissingNonce } from './conflicts'
import {
  addressInfo,
  customTxInfo,
  NATIVE,
  queuedTx,
  queueTxEntry,
  settingsChangeTxInfo,
  txAtNonce,
} from './test-helpers'

const entryAt = (nonce: number, overrides: Partial<QueueTxEntry> = {}, txOverrides: Partial<Transaction> = {}) =>
  queueTxEntry(txAtNonce(nonce, txOverrides), overrides)

const callAt = (nonce: number, methodName: string, submitted = 1, required = 2) =>
  txAtNonce(nonce, {
    txInfo: customTxInfo({ methodName }),
    executionInfo: multisigExecutionInfoBuilder()
      .with({ nonce, confirmationsSubmitted: submitted, confirmationsRequired: required })
      .build(),
  })

const moduleEntry = () =>
  queueTxEntry(queuedTx(customTxInfo(), { executionInfo: { type: 'MODULE', address: addressInfo() } }))

describe('getFlags', () => {
  const entry = queueTxEntry(queuedTx(customTxInfo()))

  it('has no flags for a trusted call', () => {
    expect(getFlags(entry, [], transactionDetailsBuilder().build())).toEqual([])
  })

  it('has no flags before the details load', () => {
    expect(getFlags(entry, [])).toEqual([])
  })

  it('flags an untrusted transaction', () => {
    const details = transactionDetailsBuilder()
      .with({ detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ trusted: false }).build() })
      .build()

    expect(getFlags(entry, [], details)).toEqual([expect.objectContaining({ key: 'untrusted', variant: 'warning' })])
  })

  it('flags a delegate call to a trusted target as a success', () => {
    const details = transactionDetailsBuilder()
      .with({ txData: transactionDataBuilder().with({ operation: 1, trustedDelegateCallTarget: true }).build() })
      .build()

    expect(getFlags(entry, [], details)).toEqual([
      expect.objectContaining({ key: 'delegate', label: 'Delegate call', variant: 'success' }),
    ])
  })

  it('warns about a delegate call to an untrusted target', () => {
    const details = transactionDetailsBuilder()
      .with({ txData: transactionDataBuilder().with({ operation: 1, trustedDelegateCallTarget: null }).build() })
      .build()

    expect(getFlags(entry, [], details)).toEqual([
      expect.objectContaining({ key: 'delegate', label: 'Unexpected delegate call', variant: 'warning' }),
    ])
  })

  it.each([
    { type: 'ADD_OWNER' as const, owner: addressInfo(), threshold: 2 },
    { type: 'REMOVE_OWNER' as const, owner: addressInfo(), threshold: 1 },
    { type: 'CHANGE_THRESHOLD' as const, threshold: 2 },
  ])('flags a confirmation policy change for $type', (settingsInfo) => {
    const settingsEntry = queueTxEntry(queuedTx(settingsChangeTxInfo(settingsInfo)))

    expect(getFlags(settingsEntry, [])).toEqual([
      expect.objectContaining({ key: 'policy', label: 'Confirmation policy change' }),
    ])
  })

  it('does not flag a settings change that keeps the confirmation policy', () => {
    const settingsEntry = queueTxEntry(queuedTx(settingsChangeTxInfo({ type: 'DELETE_GUARD' })))

    expect(getFlags(settingsEntry, [])).toEqual([])
  })

  it('flags a change of who controls funds from the row warnings', () => {
    expect(getFlags(entry, [WARNING_LABELS.policyChange, WARNING_LABELS.toSelf])).toEqual([
      expect.objectContaining({ key: 'control', label: WARNING_LABELS.policyChange, variant: 'warning' }),
    ])
  })

  it('lists every flag in order', () => {
    const settingsEntry = queueTxEntry(queuedTx(settingsChangeTxInfo({ type: 'CHANGE_THRESHOLD', threshold: 2 })))
    const details = transactionDetailsBuilder()
      .with({
        detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ trusted: false }).build(),
        txData: transactionDataBuilder().with({ operation: 1 }).build(),
      })
      .build()

    const keys = getFlags(settingsEntry, [WARNING_LABELS.policyChange], details).map(({ key }) => key)

    expect(keys).toEqual(['untrusted', 'delegate', 'policy', 'control'])
  })
})

describe('getConflicts', () => {
  const onOpen = jest.fn()

  beforeEach(() => onOpen.mockClear())

  it('has nothing for a transaction that is next and alone at its nonce', () => {
    const entry = entryAt(4, { nextNonce: 4 })

    expect(getConflicts({ entry, all: [entry], warnings: [], onOpen })).toEqual({
      runsAfter: undefined,
      sameNonce: [],
      flags: [],
      summary: undefined,
    })
  })

  it.each([
    ['sign', 'Runs after #4'],
    ['blocked', 'Blocked by #4'],
    ['waiting', 'Blocked by #4'],
  ] as const)('sums up a %s transaction behind the next nonce as "%s"', (status, label) => {
    const entry = entryAt(6, { nextNonce: 4, status })

    expect(getConflicts({ entry, all: [entry], warnings: [], onOpen }).summary).toEqual({
      kind: 'chip',
      label,
      tone: 'warning',
    })
  })

  it('sums up a rival at its nonce, then the flags', () => {
    const entry = entryAt(4, { nextNonce: 4 })
    const rival = queueTxEntry(callAt(4, 'approve'))

    expect(getConflicts({ entry, all: [entry, rival], warnings: [], onOpen }).summary).toEqual({
      kind: 'text',
      label: 'Conflict',
      tone: 'warning',
    })
    expect(getConflicts({ entry, all: [entry], warnings: [WARNING_LABELS.policyChange], onOpen }).summary).toEqual({
      kind: 'text',
      label: '1 flag',
      tone: 'warning',
    })
  })

  it('says which transaction at the next nonce it runs after and opens it', () => {
    const blocker = queueTxEntry(callAt(4, 'approve'), { status: 'sign' })
    const entry = entryAt(6, { nextNonce: 4, nextStatus: 'sign' })

    const { runsAfter } = getConflicts({ entry, all: [blocker, entry], warnings: [], onOpen, native: NATIVE })
    runsAfter?.onOpen?.()

    expect(runsAfter).toEqual({
      nonce: 4,
      earlier: 2,
      detail: 'Call approve · #4 needs your signature first.',
      onOpen: expect.any(Function),
    })
    expect(onOpen).toHaveBeenCalledWith(blocker.item.transaction.id)
  })

  it('prefers the option at the next nonce whose status matches the next status', () => {
    const waiting = queueTxEntry(callAt(4, 'approve'), { status: 'waiting' })
    const executable = queueTxEntry(callAt(4, 'transfer'), { status: 'execute' })
    const entry = entryAt(5, { nextNonce: 4, nextStatus: 'execute' })

    const { runsAfter } = getConflicts({ entry, all: [waiting, executable, entry], warnings: [], onOpen })

    expect(runsAfter?.detail).toBe('Call transfer · #4 is fully signed. Execute it first.')
  })

  it('falls back to the first option at the next nonce when no status matches', () => {
    const first = queueTxEntry(callAt(4, 'approve'), { status: 'waiting' })
    const second = queueTxEntry(callAt(4, 'transfer'), { status: 'waiting' })
    const entry = entryAt(5, { nextNonce: 4, nextStatus: 'execute' })

    const { runsAfter } = getConflicts({ entry, all: [first, second, entry], warnings: [], onOpen })

    expect(runsAfter?.detail).toBe('Call approve · #4 is fully signed. Execute it first.')
  })

  it('only describes the next nonce when no loaded transaction uses it', () => {
    const entry = entryAt(7, { nextNonce: 4 })

    expect(getConflicts({ entry, all: [entry], warnings: [], onOpen }).runsAfter).toEqual({
      nonce: 4,
      earlier: 3,
      detail: '#4 is waiting on other signers.',
      onOpen: undefined,
    })
  })

  it('ignores transactions of another Safe or chain at the next nonce', () => {
    const elsewhere = queueTxEntry(callAt(4, 'approve'), { scopeKey: 'other' })
    const entry = entryAt(5, { nextNonce: 4 })

    expect(getConflicts({ entry, all: [elsewhere, entry], warnings: [], onOpen }).runsAfter?.onOpen).toBeUndefined()
  })

  it('does not run after anything when the next nonce is unknown', () => {
    const entry = entryAt(5)

    expect(getConflicts({ entry, all: [entry], warnings: [], onOpen }).runsAfter).toBeUndefined()
  })

  it('lists the other transactions at its nonce with their signatures and opens them', () => {
    const entry = entryAt(4, { nextNonce: 4 })
    const rival = queueTxEntry(callAt(4, 'approve', 1, 3))
    const elsewhere = queueTxEntry(callAt(4, 'transfer'), { scopeKey: 'other' })
    const later = queueTxEntry(callAt(5, 'transfer'))

    const { sameNonce } = getConflicts({ entry, all: [entry, rival, elsewhere, later], warnings: [], onOpen })
    sameNonce[0].onOpen()

    expect(sameNonce).toEqual([
      {
        id: rival.item.transaction.id,
        nonce: 4,
        label: 'Call approve',
        signatures: '1 of 3 signed',
        onOpen: expect.any(Function),
      },
    ])
    expect(onOpen).toHaveBeenCalledWith(rival.item.transaction.id)
  })

  it('has no conflicts for a transaction without a nonce', () => {
    const entry = moduleEntry()

    expect(getConflicts({ entry, all: [entry, moduleEntry()], warnings: [], onOpen })).toEqual({
      runsAfter: undefined,
      sameNonce: [],
      flags: [],
      summary: undefined,
    })
  })

  it('includes the flags', () => {
    const entry = entryAt(4)

    expect(getConflicts({ entry, all: [entry], warnings: [WARNING_LABELS.policyChange], onOpen }).flags).toEqual([
      expect.objectContaining({ key: 'control' }),
    ])
  })
})

describe('getMissingNonce', () => {
  it('finds the first nonce between the Safe nonce and this one that nothing uses', () => {
    const entry = entryAt(8)
    const all = [entryAt(5), entryAt(7), entry]

    expect(getMissingNonce({ entry, all, safeNonce: 5, isComplete: true })).toBe(6)
  })

  it('is undefined when every earlier nonce is used', () => {
    const entry = entryAt(7)
    const all = [entryAt(5), entryAt(6), entry]

    expect(getMissingNonce({ entry, all, safeNonce: 5, isComplete: true })).toBeUndefined()
  })

  it('is undefined for the transaction at the Safe nonce', () => {
    const entry = entryAt(5)

    expect(getMissingNonce({ entry, all: [entry], safeNonce: 5, isComplete: true })).toBeUndefined()
  })

  it('is undefined while the queue is incomplete or narrowed', () => {
    const entry = entryAt(8)

    expect(getMissingNonce({ entry, all: [entryAt(5), entry], safeNonce: 5, isComplete: false })).toBeUndefined()
  })

  it('is undefined when the Safe nonce is unknown', () => {
    const entry = entryAt(8)

    expect(getMissingNonce({ entry, all: [entryAt(5), entry], isComplete: true })).toBeUndefined()
  })

  it('is undefined for a transaction without a nonce', () => {
    const entry = moduleEntry()

    expect(getMissingNonce({ entry, all: [entry], safeNonce: 5, isComplete: true })).toBeUndefined()
  })

  it('skips nonces below the lowest queued one: the Safe nonce can lag right after an execution', () => {
    const entry = entryAt(8)
    const all = [entryAt(6), entryAt(7), entry]

    expect(getMissingNonce({ entry, all, safeNonce: 5, isComplete: true })).toBeUndefined()
  })

  it('ignores nonces used by another Safe or chain', () => {
    const entry = entryAt(7)
    const all = [entryAt(5), entryAt(6, { scopeKey: 'other' }), entry]

    expect(getMissingNonce({ entry, all, safeNonce: 5, isComplete: true })).toBe(6)
  })
})

describe('getAlerts', () => {
  it('has no alerts without a missing nonce or warnings', () => {
    expect(getAlerts({ warnings: [] })).toEqual([])
  })

  it('warns about a missing nonce first', () => {
    expect(getAlerts({ warnings: [WARNING_LABELS.toSelf], missingNonce: 6 })).toEqual([
      {
        id: 'missing-nonce',
        tone: 'warning',
        title: '#6 has no proposal',
        description: 'Nothing after #6 can execute until a transaction uses that nonce.',
      },
      { id: WARNING_LABELS.toSelf, title: WARNING_LABELS.toSelf, tone: 'info', description: expect.any(String) },
    ])
  })

  it.each([
    [WARNING_LABELS.imitation, 'error'],
    [WARNING_LABELS.untrustedToken, 'warning'],
    [WARNING_LABELS.unknownNetwork, 'warning'],
    [WARNING_LABELS.expired, 'warning'],
    [WARNING_LABELS.toSelf, 'info'],
  ])('turns the "%s" warning into a %s alert', (warning, tone) => {
    expect(getAlerts({ warnings: [warning] })).toEqual([
      { id: warning, title: warning, tone, description: expect.any(String) },
    ])
  })

  it('leaves out warnings that are flags rather than alerts', () => {
    expect(getAlerts({ warnings: [WARNING_LABELS.policyChange, 'Something else'] })).toEqual([])
  })

  it('warns about an unofficial fallback handler after a missing nonce', () => {
    expect(getAlerts({ warnings: [], missingNonce: 6, untrustedFallbackHandler: true }).map(({ id }) => id)).toEqual([
      'missing-nonce',
      'untrusted-fallback-handler',
    ])
    expect(getAlerts({ warnings: [], untrustedFallbackHandler: true })).toEqual([
      {
        id: 'untrusted-fallback-handler',
        tone: 'warning',
        title: 'Unofficial fallback handler',
        description: 'This transaction sets an unofficial fallback handler.',
      },
    ])
  })
})
