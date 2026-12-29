import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { QueueStatus } from '@safe-global/views/features/spaces/components/SpaceQueue/types'
import { multisigExecutionInfoBuilder, multisigTransactionBuilder } from '@/tests/builders/queuedTransaction'
import { BLOCKED_HINT, EXPIRED_HINT, getActionHint, getDrawerAction } from './actions'
import { addressInfo } from './test-helpers'

const signingTx = (nonce: number, submitted = 1, required = 3): Transaction =>
  multisigTransactionBuilder()
    .with({
      txStatus: 'AWAITING_CONFIRMATIONS',
      executionInfo: multisigExecutionInfoBuilder()
        .with({ nonce, confirmationsSubmitted: submitted, confirmationsRequired: required })
        .build(),
    })
    .build()

const signedTx = (nonce: number): Transaction =>
  multisigTransactionBuilder()
    .with({
      txStatus: 'AWAITING_EXECUTION',
      executionInfo: multisigExecutionInfoBuilder().with({ nonce }).build(),
    })
    .build()

const moduleTx = (): Transaction =>
  multisigTransactionBuilder()
    .with({ executionInfo: { type: 'MODULE', address: addressInfo() } })
    .build()

const action = (tx: Transaction, status: QueueStatus, overrides: Partial<Parameters<typeof getDrawerAction>[0]> = {}) =>
  getDrawerAction({ tx, status, pending: false, expired: false, nonceTaken: false, ...overrides })

describe('getDrawerAction', () => {
  it('is pending while this browser signs or executes it, before anything else', () => {
    expect(action(signedTx(4), 'execute', { pending: true, expired: true, nonceTaken: true })).toEqual({
      kind: 'pending',
    })
  })

  it('is expired for an expired order, before a taken nonce', () => {
    expect(action(signingTx(4), 'sign', { expired: true, nonceTaken: true })).toEqual({
      kind: 'expired',
      hint: EXPIRED_HINT,
    })
  })

  it('says the nonce is taken when another transaction at it is executing', () => {
    expect(action(signingTx(4), 'sign', { nonceTaken: true, nextNonce: 3 })).toEqual({ kind: 'nonceTaken', nonce: 4 })
  })

  it('ignores a taken nonce for a transaction without a nonce', () => {
    expect(action(moduleTx(), 'waiting', { nonceTaken: true })).toEqual({ kind: 'sign', hint: undefined })
  })

  it('never offers Execute for a blocked transaction whose next nonce is unknown', () => {
    const blocked = action(signedTx(6), 'blocked')

    expect(blocked).toEqual({ kind: 'blocked', hint: BLOCKED_HINT })
    expect(getActionHint(blocked)).toBe(BLOCKED_HINT)
  })

  it('goes to the next nonce when the transaction is fully signed but not next', () => {
    expect(action(signedTx(6), 'blocked', { nextNonce: 4, nextStatus: 'execute' })).toEqual({
      kind: 'goTo',
      nonce: 4,
      hint: '#4 is fully signed. Execute it first.',
    })
  })

  it('goes to the next nonce when the user waits on others behind it', () => {
    expect(action(signingTx(6), 'waiting', { nextNonce: 4, nextStatus: 'sign' })).toEqual({
      kind: 'goTo',
      nonce: 4,
      hint: '#4 needs your signature first.',
    })
  })

  it('executes a fully signed transaction that is next', () => {
    expect(action(signedTx(4), 'execute', { nextNonce: 4 })).toEqual({ kind: 'execute' })
  })

  it('signs without a hint when the user is not the last signer', () => {
    expect(action(signingTx(4, 1, 3), 'sign', { nextNonce: 4 })).toEqual({ kind: 'sign', hint: undefined })
  })

  it('tells the user their signature is the last one when it is next', () => {
    expect(action(signingTx(4, 2, 3), 'sign', { nextNonce: 4 })).toEqual({
      kind: 'sign',
      hint: 'Yours is the last signature. You can execute right after.',
    })
  })

  it('tells the user they signed another option at the nonce', () => {
    expect(action(signingTx(4), 'sign', { nextNonce: 4, signedOther: true })).toEqual({
      kind: 'sign',
      hint: 'You signed another option at #4. Only one can execute.',
    })
  })

  it('signs when the user can sign ahead of the next nonce', () => {
    expect(action(signingTx(6), 'sign', { nextNonce: 4 })).toEqual({ kind: 'sign', hint: undefined })
  })
})

describe('getActionHint', () => {
  it('returns the hint of an expired order', () => {
    expect(getActionHint({ kind: 'expired', hint: EXPIRED_HINT })).toBe(EXPIRED_HINT)
  })

  it('returns the hint of a go-to action', () => {
    expect(getActionHint({ kind: 'goTo', nonce: 4, hint: '#4 is waiting on other signers.' })).toBe(
      '#4 is waiting on other signers.',
    )
  })

  it.each([
    { kind: 'pending' as const },
    { kind: 'nonceTaken' as const, nonce: 4 },
    { kind: 'execute' as const },
    { kind: 'sign' as const, hint: 'Yours is the last signature. You can execute right after.' },
  ])('has no hint for a $kind action', (drawerAction) => {
    expect(getActionHint(drawerAction)).toBeUndefined()
  })
})
