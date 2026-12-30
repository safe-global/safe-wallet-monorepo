import { useContext, useState, type ReactElement, type ReactNode } from 'react'
import type { SafeTransaction } from '@safe-global/types-kit'
import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeScope } from '@safe-global/views/components/tx-flow/safe-scope/context'
import TxCheckError, { getCouldNotCheckMessage } from '@/components/tx/TxCheckError'
import type { AllowlistRule } from '@/features/policy-guard/public/types'
import { usePolicyGuard, type UsePolicyGuardResult } from '@/features/policy-guard/public/hooks/usePolicyGuard'
import * as useChainsModule from '@/hooks/useChains'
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

const SEPOLIA = chainBuilder().with({ chainId: '11155111', chainName: 'Sepolia' }).build()
const NETWORK_ERROR_TEXT = getCouldNotCheckMessage(SEPOLIA.chainName)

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
      value={{ safeTx, setSafeTx, safeTxError, setSafeTxError } as unknown as SafeTxContextParams}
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
      .mockReturnValue({ chainId: SEPOLIA.chainId, safeAddress: fakerChecksummedAddress(), sdk: {} } as ReturnType<
        typeof useSafeScope
      >)
    jest.spyOn(useChainsModule, 'useHasFeature').mockReturnValue(true)
    jest.spyOn(useChainsModule, 'useCurrentChain').mockReturnValue(SEPOLIA)
  })

  it('tells the user to remove some when a first setup has 94 ETH recipients', () => {
    mockGuard({ state: { status: 'none' } })

    renderBuildError(nativeRuleFor(94))

    expect(screen.getByTestId('error-message')).toHaveTextContent(
      'This allowlist is too large. Remove some tokens or recipients.',
    )
  })

  it('tells the user to remove some when 49 tokens would be too large to remove later', () => {
    mockGuard({ state: { status: 'none' } })

    renderBuildError(rulesForTokens(49))

    expect(screen.getByTestId('error-message')).toHaveTextContent(
      'This allowlist would be too large to remove later. Remove some tokens or recipients.',
    )
  })

  it('says that the network is not responding when the guard cannot be read', () => {
    mockGuard({ error: new Error('missing response for request') })

    renderBuildError(rulesForTokens(1))

    expect(screen.getByTestId('error-message')).toHaveTextContent(NETWORK_ERROR_TEXT)
  })
})
