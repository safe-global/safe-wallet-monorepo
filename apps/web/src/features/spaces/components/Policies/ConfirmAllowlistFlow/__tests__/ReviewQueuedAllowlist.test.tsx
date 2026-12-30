import { useContext, useState, type ReactNode } from 'react'
import { fakerChecksummedAddress, fireEvent, render, screen } from '@/tests/test-utils'
import { TxFlowContext, initialContext } from '@/components/tx-flow/TxFlowProvider'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useRecoveryCheck } from '@/features/recovery/public/hooks/useRecoveryCheck'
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
import * as useChainsModule from '@/hooks/useChains'
import { mockChainId, mockSafeInfo } from '@/tests/mocks/hooks'
import { mockConfigurationRoot } from '../../mocks/configurationRoot'
import type { CancelAllowlistRequest } from '../../utils/cancelAllowlistRequest'
import ReviewQueuedAllowlist from '../ReviewQueuedAllowlist'

jest.mock('@/components/tx-flow/flows/ConfirmTx/ConfirmProposedTx', () => ({
  __esModule: true,
  default: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}))
jest.mock('@/features/recovery/public/hooks/useRecoveryCheck')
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

const SubmitButton = () => {
  const { isSubmitDisabled } = useContext(TxFlowContext)
  return <button disabled={isSubmitDisabled}>Continue</button>
}

const TxFlowState = ({ children }: { children: ReactNode }) => {
  const [isSubmitDisabled, setIsSubmitDisabled] = useState(false)
  return (
    <TxFlowContext.Provider value={{ ...initialContext, isSubmitDisabled, setIsSubmitDisabled }}>
      {children}
      <SubmitButton />
    </TxFlowContext.Provider>
  )
}

const readRecovery = (read: Partial<ReturnType<typeof useRecoveryCheck>>) =>
  jest.mocked(useRecoveryCheck).mockReturnValue({ isError: false, refetch: jest.fn(), ...read })

const renderInTxFlow = ({ isSetup }: { isSetup: boolean }) =>
  render(
    <SafeTxContext.Provider value={{ safeTx: queuedRequest() } as unknown as SafeTxContextParams}>
      <TxFlowState>
        <ReviewQueuedAllowlist onSubmit={jest.fn()} isSetup={isSetup} />
      </TxFlowState>
    </SafeTxContext.Provider>,
  )

describe('ReviewQueuedAllowlist', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
    mockChainId(CHAIN_ID)
    mockSafeInfo()
  })

  it('should, when the stored configurations hash to the queued request, list their rules', () => {
    renderReview(configurations)

    fireEvent.click(screen.getByTestId('action-item'))

    expect(screen.getAllByTestId('allowlist-rule')).toHaveLength(configurations.length)
  })

  it.each([
    ['warn when the Safe has account recovery', true, 1],
    ['not warn when the Safe has no account recovery', false, 0],
  ])('should, on a queued setup, %s', (_, hasRecovery, warnings) => {
    readRecovery({ hasRecovery })

    renderInTxFlow({ isSetup: true })

    expect(screen.queryAllByTestId('recovery-blocked-warning')).toHaveLength(warnings)
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
  })

  it.each([
    ['is being read', 'recovery-check-loading', false],
    ['could not be read', 'recovery-check-error', true],
  ])('should, while account recovery %s, keep the signer of a setup from continuing', (_, testId, isError) => {
    readRecovery({ isError })

    renderInTxFlow({ isSetup: true })

    expect(screen.getByTestId(testId)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })

  it('should, when the queued transaction is no setup, not check account recovery', () => {
    renderInTxFlow({ isSetup: false })

    expect(useRecoveryCheck).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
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
})
