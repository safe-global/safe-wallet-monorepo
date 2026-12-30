import type { ReactNode } from 'react'
import { fakerChecksummedAddress, fireEvent, render, screen } from '@/tests/test-utils'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { PolicyConfiguration } from '@/features/policy-guard/public/types'
import { encodeErc20TransferPolicyData } from '@/features/policy-guard/public/services/allowlistConfigurations'
import {
  getPolicyEngineAddress,
  getPolicyGuardAddress,
} from '@/features/policy-guard/public/services/policyEngineDeployments'
import {
  createInvalidateRootTx,
  createRequestConfigurationTx,
  getConfigurationRoot,
} from '@/features/policy-guard/public/services/policyGuardEncoders'
import * as delayRead from '@/features/policy-guard/public/hooks/usePolicyGuardDelayRead'
import * as useChainsModule from '@/hooks/useChains'
import { multiSendBatchOf } from '@/tests/builders/multiSend'
import { mockChainId, mockSafeInfo } from '@/tests/mocks/hooks'
import { mockConfigurationRoot } from '../../mocks/configurationRoot'
import { firstSetupCalls } from '../../mocks/firstSetupCalls'
import type { CancelAllowlistRequest } from '../../utils/cancelAllowlistRequest'
import ReviewQueuedAllowlist from '../ReviewQueuedAllowlist'

jest.mock('@/components/tx-flow/flows/ConfirmTx/ConfirmProposedTx', () => ({
  __esModule: true,
  default: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}))
jest.mock('@/hooks/useChainId')
jest.mock('@/hooks/useSafeInfo')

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

const queuedCancel = (root: string) => {
  const { to, data } = createInvalidateRootTx(GUARD, root)
  return safeTxBuilder()
    .with({ data: safeTxDataBuilder().with({ to, value: '0', data, operation: 0 }).build() })
    .build()
}

const renderCancelReview = (root: string, cancelled?: CancelAllowlistRequest) =>
  render(
    <SafeTxContext.Provider value={{ safeTx: queuedCancel(root) } as unknown as SafeTxContextParams}>
      <ReviewQueuedAllowlist onSubmit={jest.fn()} cancelled={cancelled} />
    </SafeTxContext.Provider>,
  )

describe('ReviewQueuedAllowlist', () => {
  beforeEach(() => {
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
    mockChainId(CHAIN_ID)
    mockSafeInfo()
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

  it.each([
    ['edit', 'Root of the edit'],
    ['removal', 'Root of the removal'],
  ] as const)(
    'should, when it confirms the queued cancel of the %s, name the root that the cancel withdraws "%s"',
    (change, label) => {
      const root = mockConfigurationRoot()
      renderCancelReview(root, { change, root })

      fireEvent.click(screen.getByTestId('action-item'))

      expect(screen.getByTestId('invalidated-root')).toHaveTextContent(label)
    },
  )

  it('should, when the queued cancel withdraws another root than the one of the cancelled edit, not name that root', () => {
    renderCancelReview(mockConfigurationRoot(), { change: 'edit', root: mockConfigurationRoot() })

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.getByTestId('invalidated-root')).not.toHaveTextContent('Root of the edit')
  })

  it('should, when the rules stored for the cancelled edit hash to the root the cancel withdraws, list them', () => {
    const root = getConfigurationRoot(configurations)
    renderCancelReview(root, { change: 'edit', root, configurations })

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.getAllByTestId('allowlist-rule')).toHaveLength(configurations.length)
  })

  it('should, when the rules stored for the cancelled edit do not hash to the root the cancel withdraws, warn and list none', () => {
    const root = mockConfigurationRoot()
    renderCancelReview(root, { change: 'edit', root, configurations })

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.getByTestId('allowlist-configuration-mismatch')).toBeInTheDocument()
    expect(screen.queryByTestId('allowlist-rule')).not.toBeInTheDocument()
  })

  it('should, when the queued cancel comes with no cancelled change, show no root and list no rules', () => {
    renderCancelReview(getConfigurationRoot(configurations))

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.queryByTestId('invalidated-root')).not.toBeInTheDocument()
    expect(screen.queryByTestId('allowlist-rule')).not.toBeInTheDocument()
    expect(screen.queryByTestId('allowlist-configuration-mismatch')).not.toBeInTheDocument()
  })

  it('should, when it confirms a queued first setup, say how long later changes wait on its guard', () => {
    const safeAddress = fakerChecksummedAddress()
    mockSafeInfo({ address: { value: safeAddress } })
    const read = jest
      .spyOn(delayRead, 'usePolicyGuardDelayRead')
      .mockReturnValue({ delaySeconds: 86_400, isError: false, refetch: jest.fn() })
    const setup = multiSendBatchOf(CHAIN_ID, firstSetupCalls({ chainId: CHAIN_ID, safeAddress, guardAddress: GUARD }))
    const safeTx = safeTxBuilder()
      .with({ data: safeTxDataBuilder().with(setup).build() })
      .build()

    render(
      <SafeTxContext.Provider value={{ safeTx } as unknown as SafeTxContextParams}>
        <ReviewQueuedAllowlist onSubmit={jest.fn()} />
      </SafeTxContext.Provider>,
    )

    expect(read).toHaveBeenCalledWith(CHAIN_ID, GUARD)
    expect(screen.getByTestId('allowlist-setup-delay')).toHaveTextContent('waits 1 day before it can be applied')
  })
})
