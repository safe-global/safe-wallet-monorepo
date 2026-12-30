import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { TypeSectionKind } from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import { CONFIGURATION_UNAVAILABLE_TITLE } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { multisigExecutionInfoBuilder } from '@/tests/builders/queuedTransaction'

import { WARNING_LABELS } from '../../utils'
import type { QueueTxEntry } from '../types'
import { getAlerts, getConflicts } from './conflicts'
import { addressInfo, customTxInfo, NATIVE, queuedTx, queueTxEntry, randomAddress, txAtNonce } from './test-helpers'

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
  const onOpen = vi.fn()

  beforeEach(() => {
    onOpen.mockClear()
  })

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

describe('getAlerts', () => {
  it('has no alerts without an expired order', () => {
    expect(getAlerts({ warnings: [WARNING_LABELS.imitation, WARNING_LABELS.toSelf] })).toEqual([])
  })

  it('warns about an expired order', () => {
    expect(getAlerts({ warnings: [WARNING_LABELS.expired] })).toEqual([
      { id: WARNING_LABELS.expired, title: WARNING_LABELS.expired, tone: 'warning', description: expect.any(String) },
    ])
  })

  describe('configurations the drawer cannot show', () => {
    const MISSING = [
      {
        id: CONFIGURATION_UNAVAILABLE_TITLE,
        title: CONFIGURATION_UNAVAILABLE_TITLE,
        tone: 'warning',
        description: expect.any(String),
      },
    ]
    const action = (state: 'unavailable' | 'loading') => ({
      id: state,
      method: 'requestConfiguration',
      to: { address: randomAddress() },
      parameters: [],
      policyConfigurations: { state },
    })

    it('warns about the configurations of a contract call', () => {
      expect(
        getAlerts({
          warnings: [],
          typeSection: {
            kind: TypeSectionKind.CONTRACT_CALL,
            rows: [],
            policyConfigurations: { state: 'unavailable' },
          },
        }),
      ).toEqual(MISSING)
    })

    it('warns once about a batch with several requests it cannot show', () => {
      expect(
        getAlerts({
          warnings: [],
          typeSection: {
            kind: TypeSectionKind.BATCH,
            summary: '3 actions',
            rows: [],
            actions: { state: 'ready', items: [action('unavailable'), action('loading'), action('unavailable')] },
          },
        }),
      ).toEqual(MISSING)
    })

    it('does not warn while the configurations load', () => {
      expect(
        getAlerts({
          warnings: [],
          typeSection: { kind: TypeSectionKind.CONTRACT_CALL, rows: [], policyConfigurations: { state: 'loading' } },
        }),
      ).toEqual([])
    })
  })
})
