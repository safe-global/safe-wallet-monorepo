import { faker } from '@faker-js/faker'
import type { ConfigurationRequestDto, LinkedTransactionDto } from '@/store/api/gateway/spacePolicies'

const hash = () => faker.string.hexadecimal({ length: 64, casing: 'lower' })

/** A Safe transaction linked to a request, queued with one of two signatures. */
export const mockLinkedTransaction = (overrides: Partial<LinkedTransactionDto> = {}): LinkedTransactionDto => ({
  safeTxHash: hash(),
  transactionHash: null,
  nonce: faker.number.int({ min: 0, max: 100 }),
  confirmations: 1,
  confirmationsRequired: 2,
  isExecuted: false,
  canRunNow: false,
  executedAt: null,
  ...overrides,
})

export const mockExecutedTransaction = (overrides: Partial<LinkedTransactionDto> = {}): LinkedTransactionDto =>
  mockLinkedTransaction({
    transactionHash: hash(),
    confirmations: 2,
    isExecuted: true,
    executedAt: 1_799_913_600,
    ...overrides,
  })

/** A request as `GET …/policies/requests` lists it: requested on its guard and waiting out the delay, by default. */
export const mockConfigurationRequest = (overrides: Partial<ConfigurationRequestDto> = {}): ConfigurationRequestDto => {
  const request = overrides.transactions?.request ?? mockExecutedTransaction()
  const safeTxHash = overrides.safeTxHash ?? request.safeTxHash ?? hash()

  return {
    safe: { chainId: '11155111', address: faker.finance.ethereumAddress() },
    kind: 'request',
    guard: faker.finance.ethereumAddress(),
    isGuardEnabled: true,
    root: hash(),
    configurations: [],
    status: 'delay',
    requestedAt: 1_799_913_600,
    readyAt: 1_800_000_000,
    expiresAt: 1_800_604_800,
    createdAt: 1_799_900_000,
    ...overrides,
    safeTxHash,
    transactions: {
      apply: [],
      cancel: [],
      ...overrides.transactions,
      request: { ...request, safeTxHash },
    },
  }
}
