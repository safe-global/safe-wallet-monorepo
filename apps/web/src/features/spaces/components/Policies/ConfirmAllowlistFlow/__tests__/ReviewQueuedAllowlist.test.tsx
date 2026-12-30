import { useContext, useState, type ReactNode } from 'react'
import { fakerChecksummedAddress, fireEvent, render, screen } from '@/tests/test-utils'
import { TxFlowContext, initialContext } from '@/components/tx-flow/TxFlowProvider'
import { safeTxBuilder, safeTxDataBuilder } from '@/tests/builders/safeTx'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import type { SafeScopeContextValue } from '@safe-global/views/components/tx-flow/safe-scope/types'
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
import * as useChainsModule from '@/hooks/useChains'
import { mockChainId, mockSafeInfo } from '@/tests/mocks/hooks'
import { mockConfigurationRoot } from '../../mocks/configurationRoot'
import type { AllowlistTokens } from '../../RecipientAllowlistFlow/utils/blockedModules'
import type { CancelAllowlistRequest } from '../../utils/cancelAllowlistRequest'
import { useBlockedModules } from '../../RecipientAllowlistFlow/hooks/useBlockedModules'
import ReviewQueuedAllowlist from '../ReviewQueuedAllowlist'

jest.mock('@/components/tx-flow/flows/ConfirmTx/ConfirmProposedTx', () => ({
  __esModule: true,
  default: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}))
jest.mock('../../RecipientAllowlistFlow/hooks/useBlockedModules', () => ({ useBlockedModules: jest.fn() }))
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

const NO_TOKENS: AllowlistTokens = { spendingLimitTokens: [], allowedTokens: [] }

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

const renderSetupReview = (allowlistTokens?: AllowlistTokens) =>
  render(
    <SafeScopeContext.Provider value={{ scope: { chainId: CHAIN_ID } } as unknown as SafeScopeContextValue}>
      <SafeTxContext.Provider value={{ safeTx: queuedRequest() } as unknown as SafeTxContextParams}>
        <TxFlowState>
          <ReviewQueuedAllowlist onSubmit={jest.fn()} allowlistTokens={allowlistTokens} />
        </TxFlowState>
      </SafeTxContext.Provider>
    </SafeScopeContext.Provider>,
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

  it('should, when the queued setup blocks account recovery, name it', () => {
    jest.mocked(useBlockedModules).mockReturnValue({
      blockedModules: { hasRecovery: true, spendingLimitTokens: [], otherModules: [] },
      isError: false,
      refetch: jest.fn(),
    })

    renderSetupReview(NO_TOKENS)

    expect(screen.getByTestId('blocked-modules-warning')).toHaveTextContent('Account recovery')
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
  })

  it('should, when the modules of a queued setup could not be read, say so', () => {
    jest.mocked(useBlockedModules).mockReturnValue({ isError: true, refetch: jest.fn() })

    renderSetupReview(NO_TOKENS)

    expect(screen.getByTestId('allowlist-modules-error')).toHaveTextContent(
      'Could not check the modules of this account.',
    )
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })

  it('should, while the modules of a queued setup are being read, keep the signer from continuing', () => {
    jest.mocked(useBlockedModules).mockReturnValue({ isError: false, refetch: jest.fn() })

    renderSetupReview(NO_TOKENS)

    expect(screen.getByTestId('allowlist-modules-loading')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })

  it('should, when the queued transaction blocks nothing new, not check the modules', () => {
    renderSetupReview(undefined)

    expect(useBlockedModules).not.toHaveBeenCalled()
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
