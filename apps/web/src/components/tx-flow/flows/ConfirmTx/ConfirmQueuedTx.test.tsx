import type { ReactNode } from 'react'
import { Interface } from 'ethers'
import { encodeMultiSendData } from '@safe-global/protocol-kit'
import { getMultiSendCallOnlyDeployment } from '@safe-global/safe-deployments'
import { OperationType, type MetaTransactionData } from '@safe-global/types-kit'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  createInvalidateRootTx,
  createRequestConfigurationTx,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { mockChainId, mockHasFeature, mockSafeInfo } from '@/tests/mocks/hooks'
import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import ConfirmQueuedTx from './ConfirmQueuedTx'

jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/useSafeInfo')
jest.mock('@/hooks/useChains')
jest.mock('@/hooks/useSpendingLimitTokenOptions', () => ({
  __esModule: true,
  default: () => ({ options: [] }),
}))
jest.mock('./ConfirmProposedTx', () => ({
  __esModule: true,
  default: ({ children, withMultisend }: { children?: ReactNode; withMultisend?: boolean }) => (
    <div data-testid="proposed-tx" data-with-multisend={String(withMultisend)}>
      {children}
    </div>
  ),
}))

const CHAIN_ID = '11155111'
const ROOT = `0x${'cd'.repeat(32)}`

const MULTI_SEND_CALL_ONLY =
  getMultiSendCallOnlyDeployment({ version: '1.4.1', network: CHAIN_ID })?.networkAddresses[CHAIN_ID] ?? ''

const batchOf = (calls: MetaTransactionData[]): MetaTransactionData => ({
  to: MULTI_SEND_CALL_ONLY,
  value: '0',
  data: new Interface(['function multiSend(bytes transactions)']).encodeFunctionData('multiSend', [
    encodeMultiSendData(calls.map((call) => ({ ...call, operation: OperationType.Call }))),
  ]),
  operation: OperationType.DelegateCall,
})

const renderReviewOf = ({ to, data, operation = OperationType.Call }: MetaTransactionData) => {
  const safeTx = safeTxBuilder()
    .with({ data: safeTxDataBuilder().with({ to, value: '0', data, operation }).build() })
    .build()

  return render(
    <SafeTxContext.Provider value={{ safeTx } as unknown as SafeTxContextParams}>
      <ConfirmQueuedTx onSubmit={jest.fn()} />
    </SafeTxContext.Provider>,
  )
}

describe('ConfirmQueuedTx', () => {
  beforeEach(() => {
    mockChainId(CHAIN_ID)
    mockSafeInfo()
    mockHasFeature(true)
  })

  it('lists the calls of a transaction to a known guard and turns the generic actions list off', async () => {
    renderReviewOf(createInvalidateRootTx(getPolicyGuardAddress(CHAIN_ID) ?? '', ROOT))

    expect(await screen.findByTestId('allowlist-setup-actions')).toBeInTheDocument()
    expect(screen.getByTestId('proposed-tx')).toHaveAttribute('data-with-multisend', 'false')
  })

  it('leaves the review of a batch that calls a known guard and another contract as it is', () => {
    const transfer = { to: fakerChecksummedAddress(), value: '0', data: '0xa9059cbb' }

    renderReviewOf(batchOf([createInvalidateRootTx(getPolicyGuardAddress(CHAIN_ID) ?? '', ROOT), transfer]))

    expect(screen.queryByTestId('allowlist-setup-actions')).not.toBeInTheDocument()
    expect(screen.getByTestId('proposed-tx')).toHaveAttribute('data-with-multisend', 'undefined')
  })

  it('warns above the actions of a batch that also does something else when the rules it requests cannot be shown', async () => {
    const transfer = { to: fakerChecksummedAddress(), value: '0', data: '0xa9059cbb' }

    renderReviewOf(batchOf([createRequestConfigurationTx(getPolicyGuardAddress(CHAIN_ID) ?? '', ROOT), transfer]))

    expect(await screen.findByTestId('allowlist-configuration-unavailable')).toBeInTheDocument()
    expect(screen.getByTestId('proposed-tx')).toHaveAttribute('data-with-multisend', 'undefined')
  })

  it('leaves the review of a transaction to any other contract as it is', () => {
    renderReviewOf(createInvalidateRootTx(fakerChecksummedAddress(), ROOT))

    expect(screen.queryByTestId('allowlist-setup-actions')).not.toBeInTheDocument()
    expect(screen.getByTestId('proposed-tx')).toHaveAttribute('data-with-multisend', 'undefined')
  })
})
