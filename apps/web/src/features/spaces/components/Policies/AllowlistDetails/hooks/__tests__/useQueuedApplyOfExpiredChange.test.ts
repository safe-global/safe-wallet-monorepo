import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { OperationType } from '@safe-global/types-kit'
import {
  cgwApi,
  type QueuedItemPage,
  type Transaction,
  type TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { GATEWAY_URL } from '@/config/gateway'
import { Errors, logError } from '@/services/exceptions'
import { server } from '@/tests/server'
import { act, fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { multisigTransactionBuilder, queuedTransactionItem } from '@/tests/builders/queuedTransaction'
import {
  multisigExecutionDetailsBuilder,
  transactionDataBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import {
  createApplyConfigurationTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { POLICY_GUARD, mockActiveAllowlist } from '../../../../../public/utils/allowlistPolicies'
import type { AllowlistRow } from '../../../utils/allowlistStatus'
import { useQueuedApplyOfExpiredChange } from '../useQueuedApplyOfExpiredChange'

jest.mock('@/services/exceptions', () => ({
  ...jest.requireActual('@/services/exceptions'),
  logError: jest.fn(),
}))

const QUEUE_URL = `${GATEWAY_URL}/v1/chains/:chainId/safes/:safeAddress/transactions/queued`
const DETAILS_URL = `${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`

const { transactionsGetTransactionQueueV1: queueEndpoint, transactionsGetTransactionByIdV1: detailsEndpoint } =
  cgwApi.endpoints

const configurationsOf = (): PolicyConfiguration[] => [
  {
    target: fakerChecksummedAddress(),
    selector: '0xa9059cbb',
    operation: OperationType.Call,
    policy: fakerChecksummedAddress(),
    data: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  },
]

const changeOfRoot = (root?: string): AllowlistRow => ({
  ...mockActiveAllowlist(),
  scheduledChange: { operation: 'update', appliesAt: 1_767_000_000, expiresAt: 1_768_000_000, root },
})

const queuedCallToGuard = (): Transaction =>
  multisigTransactionBuilder()
    .with({
      txInfo: {
        type: 'Custom',
        to: { value: POLICY_GUARD },
        dataSize: '68',
        value: '0',
        isCancellation: false,
        methodName: 'applyConfiguration',
      },
    })
    .build()

const applyDetailsOf = (
  configurations: PolicyConfiguration[],
  execution: { safeTxHash: string; nonce: number; proposer: string },
): TransactionDetails =>
  transactionDetailsBuilder()
    .with({
      txData: transactionDataBuilder()
        .with({
          to: { value: POLICY_GUARD },
          hexData: createApplyConfigurationTx(POLICY_GUARD, configurations).data,
          operation: OperationType.Call,
        })
        .build(),
      detailedExecutionInfo: multisigExecutionDetailsBuilder()
        .with({ ...execution, proposer: { value: execution.proposer } })
        .build(),
    })
    .build()

const executionOf = () => ({
  safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  nonce: faker.number.int({ min: 1, max: 500 }),
  proposer: fakerChecksummedAddress(),
})

const serveQueue = (transactions: Transaction[]) => {
  const page: QueuedItemPage = {
    results: [
      { type: 'LABEL', label: 'Next' },
      ...transactions.map((transaction) => queuedTransactionItem(transaction)),
    ],
  }
  server.use(http.get(QUEUE_URL, () => HttpResponse.json(page)))
}

const serveDetails = (detailsById: Record<string, TransactionDetails>) =>
  server.use(http.get(DETAILS_URL, ({ params }) => HttpResponse.json(detailsById[String(params.id)])))

const renderQueuedApply = (policy: AllowlistRow, isExpired: boolean, candidateId = '') => {
  const { chainId, address: safeAddress } = policy.safe
  return renderHook(() => ({
    queuedApply: useQueuedApplyOfExpiredChange(policy, isExpired),
    queue: queueEndpoint.useQueryState({ chainId, safeAddress }),
    details: detailsEndpoint.useQueryState({ chainId, id: candidateId }),
  }))
}

describe('useQueuedApplyOfExpiredChange', () => {
  it('should, while the change has not expired, not read the queue of the Safe', async () => {
    const configurations = configurationsOf()
    const queued = queuedCallToGuard()
    serveQueue([queued])
    serveDetails({ [queued.id]: applyDetailsOf(configurations, executionOf()) })

    const { result } = renderQueuedApply(changeOfRoot(getConfigurationRoot(configurations)), false)
    await act(async () => {})

    expect(result.current.queue.isUninitialized).toBe(true)
    expect(result.current.queuedApply).toBeUndefined()
  })

  it('should, when the expired row names no root, not read the queue of the Safe', async () => {
    serveQueue([queuedCallToGuard()])

    const { result } = renderQueuedApply(changeOfRoot(undefined), true)
    await act(async () => {})

    expect(result.current.queue.isUninitialized).toBe(true)
    expect(result.current.queuedApply).toBeUndefined()
  })

  it('should, when the change expired, return the queued transaction that applies the rules of the expired root', async () => {
    const expiredConfigurations = configurationsOf()
    const applyOfAnotherRoot = queuedCallToGuard()
    const applyOfExpiredRoot = queuedCallToGuard()
    const execution = executionOf()
    serveQueue([applyOfAnotherRoot, applyOfExpiredRoot])
    serveDetails({
      [applyOfAnotherRoot.id]: applyDetailsOf(configurationsOf(), executionOf()),
      [applyOfExpiredRoot.id]: applyDetailsOf(expiredConfigurations, execution),
    })

    const { result } = renderQueuedApply(changeOfRoot(getConfigurationRoot(expiredConfigurations)), true)

    await waitFor(() => expect(result.current.queuedApply).toEqual(execution))
  })

  it('should, when no queued transaction applies the rules of the expired root, return nothing', async () => {
    const applyOfAnotherRoot = queuedCallToGuard()
    serveQueue([applyOfAnotherRoot])
    serveDetails({ [applyOfAnotherRoot.id]: applyDetailsOf(configurationsOf(), executionOf()) })

    const { result } = renderQueuedApply(
      changeOfRoot(getConfigurationRoot(configurationsOf())),
      true,
      applyOfAnotherRoot.id,
    )
    await waitFor(() => expect(result.current.details.isSuccess).toBe(true))
    await act(async () => {})

    expect(result.current.queuedApply).toBeUndefined()
  })

  it('should, when the queue holds no call to the guard, ask for the details of no transaction', async () => {
    const callElsewhere = multisigTransactionBuilder().build()
    serveQueue([callElsewhere])

    const { result } = renderQueuedApply(changeOfRoot(getConfigurationRoot(configurationsOf())), true, callElsewhere.id)
    await waitFor(() => expect(result.current.queue.isSuccess).toBe(true))
    await act(async () => {})

    expect(result.current.details.isUninitialized).toBe(true)
    expect(result.current.queuedApply).toBeUndefined()
  })

  it('should, when the details of a queued transaction cannot be read, log the failure and return nothing', async () => {
    serveQueue([queuedCallToGuard()])
    server.use(http.get(DETAILS_URL, () => HttpResponse.json(null, { status: 500 })))

    const { result } = renderQueuedApply(changeOfRoot(getConfigurationRoot(configurationsOf())), true)

    await waitFor(() => expect(logError).toHaveBeenCalledWith(Errors._603, expect.objectContaining({ status: 500 })))
    expect(result.current.queuedApply).toBeUndefined()
  })
})
