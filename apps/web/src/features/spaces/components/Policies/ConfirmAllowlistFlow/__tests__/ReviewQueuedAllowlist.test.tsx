import type { ReactNode } from 'react'
import { fakerChecksummedAddress, fireEvent, render, screen } from '@/tests/test-utils'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { encodeErc20TransferPolicyData } from '@/features/policy-guard/public/services/allowlistConfigurations'
import {
  getPolicyEngineAddress,
  getPolicyGuardAddress,
} from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  createRequestConfigurationTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import * as useChainsModule from '@/hooks/useChains'
import ReviewQueuedAllowlist from '../ReviewQueuedAllowlist'

jest.mock('@/components/tx-flow/flows/ConfirmTx/ConfirmProposedTx', () => ({
  __esModule: true,
  default: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}))
jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
  useSafeScope: jest.fn(),
}))

const CHAIN_ID = '11155111'
const GUARD = getPolicyGuardAddress(CHAIN_ID)!

const configurations: PolicyConfiguration[] = [
  {
    target: fakerChecksummedAddress(),
    selector: '0xa9059cbb',
    operation: 0,
    policy: getPolicyEngineAddress(CHAIN_ID, 'ERC20TransferPolicy')!,
    data: encodeErc20TransferPolicyData([fakerChecksummedAddress()]),
  },
]

const queuedRequest = () => {
  const { to, data } = createRequestConfigurationTx(GUARD, getConfigurationRoot(configurations))
  return safeTxBuilder()
    .with({ data: safeTxDataBuilder().with({ to, value: '0', data, operation: 0 }).build() })
    .build()
}

const renderReview = (requestedConfigurations?: PolicyConfiguration[]) =>
  render(
    <SafeTxContext.Provider value={{ safeTx: queuedRequest() } as unknown as SafeTxContextParams}>
      <ReviewQueuedAllowlist onSubmit={jest.fn()} requestedConfigurations={requestedConfigurations} />
    </SafeTxContext.Provider>,
  )

describe('ReviewQueuedAllowlist', () => {
  beforeEach(() => {
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
    jest
      .mocked(useSafeScope)
      .mockReturnValue({ chainId: CHAIN_ID, safeAddress: fakerChecksummedAddress() } as unknown as ReturnType<
        typeof useSafeScope
      >)
  })

  it('should, when the stored configurations hash to the queued request, list their rules', () => {
    renderReview(configurations)

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.getAllByTestId('allowlist-rule')).toHaveLength(configurations.length)
  })

  it('should, when no configurations are stored for the queued request, list no rules', () => {
    renderReview(undefined)

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.queryByTestId('allowlist-rule')).not.toBeInTheDocument()
  })
})
