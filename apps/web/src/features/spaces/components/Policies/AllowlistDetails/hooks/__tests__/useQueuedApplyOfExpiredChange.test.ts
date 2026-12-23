import { useState } from 'react'
import { faker } from '@faker-js/faker'
import { delay, http, HttpResponse } from 'msw'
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
import { getStoreInstance } from '@/store'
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
  beforeEach(() => jest.clearAllMocks())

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

    await waitFor(() => expect(result.current.queuedApply).toEqual(expect.objectContaining(execution)))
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

  it('should, until the queue of the Safe is read, answer that it is loading', async () => {
    server.use(http.get(QUEUE_URL, () => delay('infinite')))

    const { result } = renderQueuedApply(changeOfRoot(getConfigurationRoot(configurationsOf())), true)
    await act(async () => {})

    expect(result.current.queuedApply).toBe('loading')
  })

  it('should, until the queued calls to the guard are read, answer that it is loading', async () => {
    const queued = queuedCallToGuard()
    serveQueue([queued])
    server.use(http.get(DETAILS_URL, () => delay('infinite')))

    const { result } = renderQueuedApply(changeOfRoot(getConfigurationRoot(configurationsOf())), true, queued.id)
    await waitFor(() => expect(result.current.details.isLoading).toBe(true))

    expect(result.current.queuedApply).toBe('loading')
  })

  it('should, when the queue of the Safe cannot be read, answer that it failed', async () => {
    server.use(http.get(QUEUE_URL, () => HttpResponse.json(null, { status: 500 })))

    const { result } = renderQueuedApply(changeOfRoot(getConfigurationRoot(configurationsOf())), true)

    await waitFor(() => expect(result.current.queuedApply).toBe('failed'))
  })

  it('should, when the details of a queued transaction cannot be read, log the failure and answer that it failed', async () => {
    serveQueue([queuedCallToGuard()])
    server.use(http.get(DETAILS_URL, () => HttpResponse.json(null, { status: 500 })))

    const { result } = renderQueuedApply(changeOfRoot(getConfigurationRoot(configurationsOf())), true)

    await waitFor(() => expect(result.current.queuedApply).toBe('failed'))
    expect(logError).toHaveBeenCalledWith(Errors._603, expect.objectContaining({ status: 500 }))
  })

  it('should, when the details of one queued transaction cannot be read, still find the apply behind it', async () => {
    const expiredConfigurations = configurationsOf()
    const unreadable = queuedCallToGuard()
    const applyOfExpiredRoot = queuedCallToGuard()
    const execution = executionOf()
    serveQueue([unreadable, applyOfExpiredRoot])
    server.use(
      http.get(DETAILS_URL, ({ params }) =>
        params.id === unreadable.id
          ? HttpResponse.json(null, { status: 500 })
          : HttpResponse.json(applyDetailsOf(expiredConfigurations, execution)),
      ),
    )

    const { result } = renderQueuedApply(changeOfRoot(getConfigurationRoot(expiredConfigurations)), true)

    await waitFor(() => expect(result.current.queuedApply).toEqual(expect.objectContaining(execution)))
    expect(logError).toHaveBeenCalledWith(Errors._603, expect.objectContaining({ status: 500 }))
  })

  it('should, when the row changes to another expired change, not answer with the apply of the first', async () => {
    const expiredConfigurations = configurationsOf()
    const applyOfExpiredRoot = queuedCallToGuard()
    const execution = executionOf()
    serveQueue([applyOfExpiredRoot])
    serveDetails({ [applyOfExpiredRoot.id]: applyDetailsOf(expiredConfigurations, execution) })
    const first = changeOfRoot(getConfigurationRoot(expiredConfigurations))
    const second = { ...changeOfRoot(getConfigurationRoot(configurationsOf())), safe: first.safe }
    const { result } = renderHook(() => {
      const [policy, setPolicy] = useState(first)
      return { queuedApply: useQueuedApplyOfExpiredChange(policy, true), setPolicy }
    })
    await waitFor(() => expect(result.current.queuedApply).toEqual(expect.objectContaining(execution)))

    act(() => result.current.setPolicy(second))

    expect(result.current.queuedApply).toBeUndefined()
  })

  it('should, while the queue of the Safe is read again, keep the apply it found', async () => {
    const expiredConfigurations = configurationsOf()
    const applyOfExpiredRoot = queuedCallToGuard()
    const execution = executionOf()
    const policy = changeOfRoot(getConfigurationRoot(expiredConfigurations))
    const { chainId, address: safeAddress } = policy.safe
    serveQueue([applyOfExpiredRoot])
    serveDetails({ [applyOfExpiredRoot.id]: applyDetailsOf(expiredConfigurations, execution) })
    const seen: unknown[] = []
    const { result } = renderHook(() => {
      const queuedApply = useQueuedApplyOfExpiredChange(policy, true)
      seen.push(queuedApply)
      return queuedApply
    })
    await waitFor(() => expect(result.current).toEqual(expect.objectContaining(execution)))
    const rendersUntilFound = seen.length
    const later = queuedCallToGuard()
    const readIds: string[] = []
    serveQueue([later, applyOfExpiredRoot])
    server.use(
      http.get(DETAILS_URL, ({ params }) => {
        readIds.push(String(params.id))
        return HttpResponse.json(applyDetailsOf(configurationsOf(), executionOf()))
      }),
    )

    await act(async () => {
      await getStoreInstance().dispatch(queueEndpoint.initiate({ chainId, safeAddress }, { forceRefetch: true }))
    })
    await waitFor(() => expect(readIds).toContain(later.id))
    await act(async () => {})

    expect(seen.length).toBeGreaterThan(rendersUntilFound)
    expect(seen.slice(rendersUntilFound)).toEqual(
      seen.slice(rendersUntilFound).map(() => expect.objectContaining(execution)),
    )
  })
})
