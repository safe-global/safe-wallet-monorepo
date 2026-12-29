import { faker } from '@faker-js/faker'
import type { PendingTransactionDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { fakerChecksummedAddress } from '@/tests/test-utils'
import { toQueuedTransactionFields } from '../queuedTransactionFields'

const pendingTransaction = (overrides: Partial<PendingTransactionDto> = {}): PendingTransactionDto => ({
  safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  nonce: faker.number.int({ min: 1, max: 500 }),
  confirmations: 1,
  confirmationsRequired: 2,
  proposedAt: faker.number.int({ min: 1_700_000_000, max: 1_800_000_000 }),
  proposer: null,
  ...overrides,
})

describe('toQueuedTransactionFields', () => {
  it('should give the row the hash, nonce, signatures and proposal time of the queued transaction', () => {
    const transaction = pendingTransaction({ nonce: 42, confirmations: 1, confirmationsRequired: 3 })

    expect(toQueuedTransactionFields(transaction)).toEqual({
      safeTxHash: transaction.safeTxHash,
      nonce: 42,
      confirmationsSubmitted: 1,
      confirmationsRequired: 3,
      proposedAt: transaction.proposedAt,
    })
  })

  it('should, when CGW knows who proposed the transaction, give the row its proposer', () => {
    const proposer = fakerChecksummedAddress()

    expect(toQueuedTransactionFields(pendingTransaction({ proposer }))).toEqual(expect.objectContaining({ proposer }))
  })
})
