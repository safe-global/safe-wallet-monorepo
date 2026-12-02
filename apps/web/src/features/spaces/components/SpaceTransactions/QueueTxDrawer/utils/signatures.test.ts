import type { AddressInfo, MultisigExecutionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueStatus } from '@safe-global/views/features/spaces/components/SpaceQueue/types'
import { formatDateTime } from '@safe-global/utils/utils/date'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { multisigExecutionInfoBuilder, multisigTransactionBuilder } from '@/tests/builders/queuedTransaction'
import {
  moduleExecutionDetailsBuilder,
  multisigConfirmationBuilder,
  multisigExecutionDetailsBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import { getKnownNestedOwner, getSignatures, getWaitingOn } from './signatures'
import { addressInfo } from './test-helpers'

const SAFE_NAME = 'Treasury'
const noName = () => undefined

const summaryTx = (submitted: number, required: number) =>
  multisigTransactionBuilder()
    .with({
      executionInfo: multisigExecutionInfoBuilder()
        .with({ confirmationsSubmitted: submitted, confirmationsRequired: required })
        .build(),
    })
    .build()

const confirmation = (signer: AddressInfo, submittedAt: number) =>
  multisigConfirmationBuilder().with({ signer, submittedAt }).build()

const withExecution = (execution: Partial<MultisigExecutionDetails>) =>
  transactionDetailsBuilder()
    .with({ detailedExecutionInfo: multisigExecutionDetailsBuilder().with(execution).build() })
    .build()

const signatures = (args: Partial<Parameters<typeof getSignatures>[0]> = {}) =>
  getSignatures({
    tx: summaryTx(1, 2),
    detailsLoading: false,
    status: 'waiting',
    wallets: new Set(),
    resolveName: noName,
    safeName: SAFE_NAME,
    ...args,
  })

describe('getSignatures', () => {
  describe('before the details load', () => {
    it('counts the signatures from the summary and is loading', () => {
      expect(signatures({ tx: summaryTx(1, 3), detailsLoading: true })).toEqual({
        count: 1,
        threshold: 3,
        tone: 'warning',
        rows: [],
        loading: true,
        meta: '2 more needed',
      })
    })

    it('has no meta once the threshold is met', () => {
      expect(signatures({ tx: summaryTx(2, 2), status: 'execute' })).toEqual({
        count: 2,
        threshold: 2,
        tone: 'success',
        rows: [],
        loading: false,
        meta: undefined,
      })
    })

    it('counts nothing for a module transaction', () => {
      const tx = multisigTransactionBuilder()
        .with({ executionInfo: { type: 'MODULE', address: addressInfo() } })
        .build()
      const details = transactionDetailsBuilder()
        .with({ detailedExecutionInfo: moduleExecutionDetailsBuilder().build() })
        .build()

      expect(signatures({ tx, details })).toEqual({
        count: 0,
        threshold: 0,
        tone: 'warning',
        rows: [],
        loading: false,
        meta: undefined,
      })
    })
  })

  it.each<[QueueStatus, 'success' | 'warning']>([
    ['sign', 'success'],
    ['execute', 'success'],
    ['waiting', 'warning'],
    ['blocked', 'warning'],
  ])('has a %s tone of %s', (status, tone) => {
    expect(signatures({ status }).tone).toBe(tone)
  })

  describe('once the details load', () => {
    const alice = addressInfo('Alice')
    const bob = addressInfo('Bob')
    const carol = addressInfo()

    it('lists the creator, then the signers in the order they signed, then those still needed', () => {
      const details = withExecution({
        submittedAt: 100,
        proposer: alice,
        signers: [alice, bob, carol],
        confirmationsRequired: 3,
        confirmations: [confirmation(bob, 300), confirmation(alice, 200)],
      })

      expect(signatures({ details })).toEqual({
        count: 2,
        threshold: 3,
        tone: 'warning',
        loading: false,
        meta: '1 more from 1 signer',
        note: undefined,
        rows: [
          { id: 'created', status: 'created', name: 'Alice', time: formatDateTime(100) },
          {
            id: alice.value,
            status: 'signed',
            signer: { address: alice.value, name: 'Alice' },
            time: formatDateTime(200),
            you: false,
          },
          {
            id: bob.value,
            status: 'signed',
            signer: { address: bob.value, name: 'Bob' },
            time: formatDateTime(300),
            you: false,
          },
          { id: carol.value, status: 'needed', signer: { address: carol.value, name: undefined }, you: false },
        ],
      })
    })

    it('counts zero confirmations and every signer as needed', () => {
      const details = withExecution({ signers: [alice, bob], confirmationsRequired: 2, confirmations: [] })

      const result = signatures({ details })

      expect(result.count).toBe(0)
      expect(result.meta).toBe('2 more from 2 signers')
      expect(result.rows.slice(1).map((row) => row.status)).toEqual(['needed', 'needed'])
    })

    it('marks the remaining signers as not needed once the threshold is met', () => {
      const details = withExecution({
        signers: [alice, bob],
        confirmationsRequired: 1,
        confirmations: [confirmation(alice, 200)],
      })

      const result = signatures({ details, status: 'execute' })

      expect(result.meta).toBeUndefined()
      expect(result.rows[2]).toMatchObject({ id: bob.value, status: 'not-needed' })
    })

    it("marks the user's wallets as theirs, whatever the address case", () => {
      const details = withExecution({
        signers: [alice, bob],
        confirmationsRequired: 2,
        confirmations: [confirmation(alice, 200)],
      })

      const result = signatures({ details, wallets: new Set([bob.value.toLowerCase()]) })

      expect(result.rows[1]).toMatchObject({ id: alice.value, you: false })
      expect(result.rows[2]).toMatchObject({ id: bob.value, you: true })
      expect(result.note).toBeUndefined()
    })

    it('tells the user they are not a signer when none of their wallets signs the Safe', () => {
      const details = withExecution({ signers: [alice] })

      expect(signatures({ details, wallets: new Set([carol.value.toLowerCase()]), isNestedOwner: false }).note).toBe(
        "You aren't a signer of Treasury.",
      )
    })

    it('counts an owner through a nested Safe as a signer', () => {
      const details = withExecution({ signers: [alice] })

      expect(
        signatures({ details, wallets: new Set([carol.value.toLowerCase()]), isNestedOwner: true }).note,
      ).toBeUndefined()
    })

    it('says nothing until it is known whether the user owns a nested Safe', () => {
      const details = withExecution({ signers: [alice] })

      expect(signatures({ details, wallets: new Set([carol.value.toLowerCase()]) }).note).toBeUndefined()
    })

    it('does not tell a disconnected user they are not a signer', () => {
      const details = withExecution({ signers: [alice] })

      expect(signatures({ details, wallets: new Set() }).note).toBeUndefined()
    })

    it('prefers the address book name over the gateway name', () => {
      const details = withExecution({ proposer: alice, signers: [alice], confirmations: [confirmation(alice, 200)] })

      const result = signatures({ details, resolveName: () => 'My key' })

      expect(result.rows[0]).toMatchObject({ status: 'created', name: 'My key' })
      expect(result.rows[1]).toMatchObject({ signer: { address: alice.value, name: 'My key' } })
    })

    it('names the creator by a shortened address when nothing names it', () => {
      const details = withExecution({ proposer: carol, signers: [carol] })

      expect(signatures({ details }).rows[0]).toMatchObject({ name: shortenAddress(carol.value) })
    })

    it('names the delegate who proposed it when there is no proposer', () => {
      const delegate = addressInfo('Delegate')
      const details = withExecution({ proposer: null, proposedByDelegate: delegate })

      expect(signatures({ details }).rows[0]).toMatchObject({ name: 'Delegate' })
    })

    it('names the delegate who proposed it over the owner the gateway lists as proposer', () => {
      const delegate = addressInfo('Delegate')
      const details = withExecution({ proposer: alice, proposedByDelegate: delegate })

      expect(signatures({ details }).rows[0]).toMatchObject({ name: 'Delegate' })
    })

    it('says the creator is unknown when nobody proposed it', () => {
      const details = withExecution({ proposer: null, proposedByDelegate: null })

      expect(signatures({ details }).rows[0]).toMatchObject({ name: 'Unknown' })
    })
  })
})

describe('getWaitingOn', () => {
  const base = { count: 0, threshold: 2, tone: 'warning' as const, loading: false }

  it('is undefined until the details list the signers', () => {
    expect(getWaitingOn({ ...base, rows: [] })).toBeUndefined()
  })

  it('names the other signers still needed, by name or shortened address', () => {
    const unnamed = addressInfo().value

    expect(
      getWaitingOn({
        ...base,
        rows: [
          { id: 'created', status: 'created', name: 'Alice' },
          { id: 'a', status: 'signed', signer: { address: addressInfo().value, name: 'Alice' } },
          { id: 'b', status: 'needed', signer: { address: addressInfo().value, name: 'Bob' } },
          { id: 'c', status: 'needed', signer: { address: unnamed } },
          { id: 'd', status: 'needed', signer: { address: addressInfo().value, name: 'Me' }, you: true },
          { id: 'e', status: 'not-needed', signer: { address: addressInfo().value, name: 'Eve' } },
        ],
      }),
    ).toEqual(['Bob', shortenAddress(unnamed)])
  })

  it('is empty when nobody else is needed', () => {
    expect(getWaitingOn({ ...base, rows: [{ id: 'created', status: 'created', name: 'Alice' }] })).toEqual([])
  })
})

describe('getKnownNestedOwner', () => {
  const connected = '0x00000000000000000000000000000000000000Aa'
  const other = '0x00000000000000000000000000000000000000bb'

  it("is false only when the connected wallet is the user's only signer wallet", () => {
    expect(getKnownNestedOwner(false, new Set([connected.toLowerCase()]), connected)).toBe(false)
  })

  it('is unknown when linked signer wallets are not connected, so no note shows', () => {
    expect(getKnownNestedOwner(false, new Set([connected.toLowerCase(), other]), connected)).toBeUndefined()
    expect(getKnownNestedOwner(false, new Set([other]), connected)).toBeUndefined()
    expect(getKnownNestedOwner(false, new Set([other]), undefined)).toBeUndefined()
  })

  it('is true whenever the connected wallet owns a nested Safe', () => {
    expect(getKnownNestedOwner(true, new Set([other]), connected)).toBe(true)
  })

  it('is unknown while the check loads', () => {
    expect(getKnownNestedOwner(undefined, new Set([connected.toLowerCase()]), connected)).toBeUndefined()
    expect(getKnownNestedOwner(null, new Set([connected.toLowerCase()]), connected)).toBeUndefined()
  })
})
