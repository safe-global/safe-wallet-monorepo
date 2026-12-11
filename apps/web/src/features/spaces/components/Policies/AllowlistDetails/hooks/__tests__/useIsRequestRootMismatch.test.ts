import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { OperationType } from '@safe-global/types-kit'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { fakerChecksummedAddress, renderHook, waitFor } from '@/tests/test-utils'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  createRequestConfigurationTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { useTransactionsGetTransactionByIdV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { PendingAllowlistPolicy } from '@safe-global/views/features/spaces/components/Policies/types'
import { getPendingTxId } from '../../../utils/mapPendingPolicies'
import { useIsRequestRootMismatch } from '../useIsRequestRootMismatch'

const SEPOLIA = '11155111'
const GUARD = getPolicyGuardAddress(SEPOLIA) ?? ''

const configurationOf = (): PolicyConfiguration[] => [
  {
    target: fakerChecksummedAddress(),
    selector: '0xa9059cbb',
    operation: OperationType.Call,
    policy: fakerChecksummedAddress(),
    data: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  },
]

const queuedRequest = (step: PendingAllowlistPolicy['step'] = 'request') => ({
  safe: { chainId: SEPOLIA, address: fakerChecksummedAddress() },
  safeTxHash: faker.string.hexadecimal({ length: 64, casing: 'lower' }),
  step,
})

const serveRequestOf = (configurations: PolicyConfiguration[]) => {
  const request = createRequestConfigurationTx(GUARD, getConfigurationRoot(configurations))
  const details = transactionDetailsBuilder()
    .with({
      txData: transactionDataBuilder()
        .with({ to: { value: GUARD }, hexData: request.data, operation: OperationType.Call })
        .build(),
    })
    .build()
  server.use(http.get(`${GATEWAY_URL}/v1/chains/:chainId/transactions/:id`, () => HttpResponse.json(details)))
}

const renderCheck = (step: PendingAllowlistPolicy['step'], served: PolicyConfiguration[]) => {
  const policy = queuedRequest(step)
  return renderHook(() => ({
    isMismatch: useIsRequestRootMismatch(policy, served),
    transaction: useTransactionsGetTransactionByIdV1Query({ chainId: SEPOLIA, id: getPendingTxId(policy) }),
  }))
}

describe('useIsRequestRootMismatch', () => {
  it('should, when the rules from the server hash to the root the transaction requests, find no mismatch', async () => {
    const configurations = configurationOf()
    serveRequestOf(configurations)

    const { result } = renderCheck('request', configurations)

    await waitFor(() => expect(result.current.transaction.isSuccess).toBe(true))
    expect(result.current.isMismatch).toBe(false)
  })

  it("should, when the rules from the server don't hash to the root the transaction requests, find a mismatch", async () => {
    serveRequestOf(configurationOf())

    const { result } = renderCheck('request', configurationOf())

    await waitFor(() => expect(result.current.isMismatch).toBe(true))
  })

  it('should, when the queued transaction applies the change, not check its rules', async () => {
    serveRequestOf(configurationOf())

    const { result } = renderCheck('apply', configurationOf())

    await waitFor(() => expect(result.current.transaction.isSuccess).toBe(true))
    expect(result.current.isMismatch).toBe(false)
  })
})
