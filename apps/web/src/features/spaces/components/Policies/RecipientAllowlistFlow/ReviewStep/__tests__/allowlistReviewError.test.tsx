import { useContext, useState, type ReactElement, type ReactNode } from 'react'
import type { SafeTransaction } from '@safe-global/types-kit'
import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import { safeTxContextBuilder } from '@/tests/builders/safeTxContext'
import { mockCurrentChain, mockHasFeature } from '@/tests/mocks/hooks'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import TxCheckError, { getCouldNotCheckMessage } from '@/components/tx/TxCheckError'
import type { AllowlistRule } from '@/features/policy-guard/public/types'
import { usePolicyGuard, type UsePolicyGuardResult } from '@/features/policy-guard/public/hooks/usePolicyGuard'
import { MAX_POLICY_CONFIGURATIONS } from '@/features/policy-guard/public/services/allowlistConfigurations'
import { SAFE_SETTER_SELECTORS } from '@/features/policy-guard/public/services/guardExit'
import { createAllowlistSetupTxs } from '@/features/policy-guard/public/services/createAllowlistSetupTxs'
import { useBuildAllowlistTransaction } from '../useBuildAllowlistTransaction'

jest.mock('@safe-global/views/components/tx-flow/safe-scope/context', () => ({
  ...jest.requireActual('@safe-global/views/components/tx-flow/safe-scope/context'),
  useSafeScope: jest.fn(),
}))
jest.mock('@/features/policy-guard/public/hooks/usePolicyGuard', () => ({
  ...jest.requireActual('@/features/policy-guard/public/hooks/usePolicyGuard'),
  usePolicyGuard: jest.fn(),
}))
jest.mock('../../../hooks/useHeldRequests', () => ({ useHeldRequests: () => ({}) }))
jest.mock('@/hooks/useChains')

const SEPOLIA = { chainId: '11155111', chainName: 'Sepolia' }
const SAFE = fakerChecksummedAddress()

const FIRST_SETUP_DEFAULT_RULES = createAllowlistSetupTxs({
  chainId: SEPOLIA.chainId,
  safeAddress: SAFE,
  guardAddress: fakerChecksummedAddress(),
  guardState: { status: 'none' },
  configurations: [],
}).configurations.length
const MAX_ETH_RECIPIENTS_IN_FIRST_SETUP = MAX_POLICY_CONFIGURATIONS - FIRST_SETUP_DEFAULT_RULES
const REMOVAL_RULES_PER_TOKEN = 2
const MAX_REMOVABLE_TOKENS = Math.floor(
  (MAX_POLICY_CONFIGURATIONS - SAFE_SETTER_SELECTORS.length) / REMOVAL_RULES_PER_TOKEN,
)

const mockGuard = (result: Partial<UsePolicyGuardResult>) =>
  jest.mocked(usePolicyGuard).mockReturnValue({ isLoading: false, isRetrying: false, refetch: jest.fn(), ...result })

const rulesForTokens = (count: number): AllowlistRule[] =>
  Array.from({ length: count }, () => ({
    tokenAddress: fakerChecksummedAddress(),
    recipients: [fakerChecksummedAddress()],
  }))

const nativeRuleFor = (count: number): AllowlistRule[] => [
  { tokenAddress: ZERO_ADDRESS, recipients: Array.from({ length: count }, () => fakerChecksummedAddress()) },
]

const SafeTxState = ({ children }: { children: ReactNode }): ReactElement => {
  const [safeTx, setSafeTx] = useState<SafeTransaction>()
  const [safeTxError, setSafeTxError] = useState<Error>()
  return (
    <SafeTxContext.Provider
      value={safeTxContextBuilder().with({ safeTx, setSafeTx, safeTxError, setSafeTxError }).build()}
    >
      {children}
    </SafeTxContext.Provider>
  )
}

const BuildError = ({ rules }: { rules: AllowlistRule[] }): ReactElement | null => {
  const { safeTxError } = useContext(SafeTxContext)
  useBuildAllowlistTransaction(rules)
  return safeTxError ? <TxCheckError error={safeTxError} /> : null
}

const renderBuildError = (rules: AllowlistRule[]) =>
  render(
    <SafeTxState>
      <BuildError rules={rules} />
    </SafeTxState>,
  )

describe('the error of an allowlist that cannot be set up', () => {
  beforeEach(() => {
    jest
      .mocked(useSafeScope)
      .mockReturnValue({ chainId: SEPOLIA.chainId, safeAddress: SAFE, sdk: {} } as ReturnType<typeof useSafeScope>)
    mockHasFeature(true)
    mockCurrentChain(SEPOLIA)
  })

  it('tells the user to remove some when a first setup has one ETH recipient too many', () => {
    mockGuard({ state: { status: 'none' } })

    renderBuildError(nativeRuleFor(MAX_ETH_RECIPIENTS_IN_FIRST_SETUP + 1))

    expect(screen.getByTestId('error-message')).toHaveTextContent(
      'This allowlist is too large. Remove some tokens or recipients.',
    )
  })

  it('tells the user to remove some when one token too many would be too large to remove later', () => {
    mockGuard({ state: { status: 'none' } })

    renderBuildError(rulesForTokens(MAX_REMOVABLE_TOKENS + 1))

    expect(screen.getByTestId('error-message')).toHaveTextContent(
      'This allowlist would be too large to remove later. Remove some tokens or recipients.',
    )
  })

  it('says that the network is not responding when the guard cannot be read', () => {
    mockGuard({ error: new Error('missing response for request') })

    renderBuildError(rulesForTokens(1))

    expect(screen.getByTestId('error-message')).toHaveTextContent(getCouldNotCheckMessage(SEPOLIA.chainName))
  })
})
