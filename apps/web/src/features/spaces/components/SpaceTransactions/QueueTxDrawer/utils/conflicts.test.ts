import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { multisigExecutionInfoBuilder } from '@/tests/builders/queuedTransaction'

import { WARNING_LABELS } from '../../utils'
import type { QueueTxEntry } from '../types'
import { getAlerts, getConflicts, getMissingNonce } from './conflicts'
import { addressInfo, customTxInfo, NATIVE, queuedTx, queueTxEntry, txAtNonce } from './test-helpers'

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

describe('getConflicts', () => {
  const onOpen = jest.fn()

  beforeEach(() => onOpen.mockClear())

  it('has nothing for a transaction that is next and alone at its nonce', () => {
    const entry = entryAt(4, { nextNonce: 4 })

    expect(getConflicts({ entry, all: [entry], onOpen })).toEqual({ runsAfter: undefined, sameNonce: [] })
  })

  it('says which transaction at the next nonce it runs after and opens it', () => {
    const blocker = queueTxEntry(callAt(4, 'approve'), { status: 'sign' })
    const entry = entryAt(6, { nextNonce: 4, nextStatus: 'sign' })

    const { runsAfter } = getConflicts({ entry, all: [blocker, entry], onOpen, native: NATIVE })
    runsAfter?.onOpen?.()

    expect(runsAfter).toEqual({
      nonce: 4,
      earlier: 2,
      blocked: true,
      detail: 'Call approve',
      onOpen: expect.any(Function),
    })
    expect(onOpen).toHaveBeenCalledWith(blocker.item.transaction.id)
  })

  it.each([
    ['sign', false],
    ['blocked', true],
    ['waiting', true],
  ] as const)('marks a %s transaction behind the next nonce as blocked: %s', (status, blocked) => {
    const entry = entryAt(6, { nextNonce: 4, status })

    expect(getConflicts({ entry, all: [entry], onOpen }).runsAfter?.blocked).toBe(blocked)
  })

  it('prefers the option at the next nonce whose status matches the next status', () => {
    const waiting = queueTxEntry(callAt(4, 'approve'), { status: 'waiting' })
    const executable = queueTxEntry(callAt(4, 'transfer'), { status: 'execute' })
    const entry = entryAt(5, { nextNonce: 4, nextStatus: 'execute' })

    const { runsAfter } = getConflicts({ entry, all: [waiting, executable, entry], onOpen })

    expect(runsAfter?.detail).toBe('Call transfer')
  })

  it('falls back to the first option at the next nonce when no status matches', () => {
    const first = queueTxEntry(callAt(4, 'approve'), { status: 'waiting' })
    const second = queueTxEntry(callAt(4, 'transfer'), { status: 'waiting' })
    const entry = entryAt(5, { nextNonce: 4, nextStatus: 'execute' })

    const { runsAfter } = getConflicts({ entry, all: [first, second, entry], onOpen })

    expect(runsAfter?.detail).toBe('Call approve')
  })

  it('only describes the next nonce when no loaded transaction uses it', () => {
    const entry = entryAt(7, { nextNonce: 4 })

    expect(getConflicts({ entry, all: [entry], onOpen }).runsAfter).toEqual({
      nonce: 4,
      earlier: 3,
      blocked: true,
      detail: '#4 is waiting on other signers.',
      onOpen: undefined,
    })
  })

  it('ignores transactions of another Safe or chain at the next nonce', () => {
    const elsewhere = queueTxEntry(callAt(4, 'approve'), { scopeKey: 'other' })
    const entry = entryAt(5, { nextNonce: 4 })

    expect(getConflicts({ entry, all: [elsewhere, entry], onOpen }).runsAfter?.onOpen).toBeUndefined()
  })

  it('does not run after anything when the next nonce is unknown', () => {
    const entry = entryAt(5)

    expect(getConflicts({ entry, all: [entry], onOpen }).runsAfter).toBeUndefined()
  })

  it('lists the other transactions at its nonce with their signatures and opens them', () => {
    const entry = entryAt(4, { nextNonce: 4 })
    const rival = queueTxEntry(callAt(4, 'approve', 1, 3))
    const elsewhere = queueTxEntry(callAt(4, 'transfer'), { scopeKey: 'other' })
    const later = queueTxEntry(callAt(5, 'transfer'))

    const { sameNonce } = getConflicts({ entry, all: [entry, rival, elsewhere, later], onOpen })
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

    expect(getConflicts({ entry, all: [entry, moduleEntry()], onOpen })).toEqual({
      runsAfter: undefined,
      sameNonce: [],
    })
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
  it('has no alerts without a missing nonce or an expired order', () => {
    expect(getAlerts({ warnings: [WARNING_LABELS.imitation, WARNING_LABELS.toSelf] })).toEqual([])
  })

  it('warns about a missing nonce, then an expired order', () => {
    expect(getAlerts({ warnings: [WARNING_LABELS.expired], missingNonce: 6 })).toEqual([
      {
        id: 'missing-nonce',
        tone: 'warning',
        title: '#6 has no proposal',
        description: 'Nothing after #6 can execute until a transaction uses that nonce.',
      },
      { id: WARNING_LABELS.expired, title: WARNING_LABELS.expired, tone: 'warning', description: expect.any(String) },
    ])
  })
})
