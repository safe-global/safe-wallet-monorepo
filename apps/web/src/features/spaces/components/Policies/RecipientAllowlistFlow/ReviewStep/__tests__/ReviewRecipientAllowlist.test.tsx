import { cloneElement, type ReactElement, type ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { fireEvent, render, screen, waitFor, within } from '@/tests/test-utils'
import { chainBuilder } from '@/tests/builders/chains'
import * as useChainsModule from '@/hooks/useChains'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { SafeTxContext, type SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { TxFlowContext, initialContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import type { SafeAccountOption } from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import type { AllowlistEntry } from '@safe-global/views/features/spaces/components/Policies/types'
import {
  POLICY_LABELS,
  RULE_REVOKED_RECIPIENTS_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import { createAllowlistEntry, type AllowlistFormRecipient, type RecipientAllowlistFlowData } from '../../types'
import type { PolicyGuardState } from '@/features/policy-guard/public/types'
import {
  buildAllowlistChangeConfigurations,
  buildAllowlistConfigurations,
  encodeErc20TransferPolicyData,
} from '@/features/policy-guard/public/services/allowlistConfigurations'
import { createAllowlistSetupTxs } from '@/features/policy-guard/public/services/createAllowlistSetupTxs'
import { getConfigurationRoot } from '@/features/policy-guard/public/services/policyGuardEncoders'
import { getPolicyGuardAddress } from '@/features/policy-guard/public/services/policyEngineDeployments'
import { getDefaultFallbackHandlerAddress } from '@/features/policy-guard/public/services/fallbackHandlers'
import { POLICY_GUARD_DELAY_SECONDS } from '@safe-global/utils/features/policy-guard/constants'
import { mockSafeInfo, mockWallet } from '@/tests/mocks/hooks'
import { groupSafeAccounts } from '../../../SafeAccountSelector/utils'
import { useRecipientAllowlistSafeAccounts } from '../../hooks/useRecipientAllowlistSafeAccounts'
import { useGuardStatus } from '../../hooks/useGuardStatus'
import useHeldTokenAddresses from '../../hooks/useHeldTokenAddresses'
import useSpendingLimitTokenOptions from '@/hooks/useSpendingLimitTokenOptions'
import { useBuildAllowlistTransaction } from '../useBuildAllowlistTransaction'
import { useSaveAllowlistConfiguration } from '../../hooks/useSaveAllowlistConfiguration'
import { toAllowlistRules } from '../../utils/allowlistEdit'
import ReviewRecipientAllowlist from '..'
import RecipientAllowlistFlow from '../..'

const SEPOLIA = '11155111'
const SAFE = checksumAddress(faker.finance.ethereumAddress())
const RECIPIENT = checksumAddress(faker.finance.ethereumAddress())
const OTHER = checksumAddress(faker.finance.ethereumAddress())
const USDC = checksumAddress(faker.finance.ethereumAddress())
const SCOPE_KEY: `${string}:${string}` = `${SEPOLIA}:${SAFE}`
const WALLET = checksumAddress(faker.finance.ethereumAddress())
const TOM = checksumAddress(faker.finance.ethereumAddress())
const mockResolveName = (address: string): string => ({ [RECIPIENT]: 'Alice', [TOM]: 'Tom' })[address] ?? ''
const PRIYA = checksumAddress(faker.finance.ethereumAddress())

jest.mock('../useBuildAllowlistTransaction', () => ({ useBuildAllowlistTransaction: jest.fn() }))
jest.mock('@safe-global/views/components/ui/tooltip', () => ({
  ...jest.requireActual('@safe-global/views/components/ui/tooltip'),
  Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children, render }: { children: ReactNode; render?: ReactElement }) =>
    render ? cloneElement(render, {}, children) : <>{children}</>,
  TooltipContent: ({ children }: { children: ReactNode }) => <div data-testid="tooltip-content">{children}</div>,
}))
jest.mock('@/hooks/useSafeInfo', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('@/hooks/wallets/useWallet', () => ({
  __esModule: true,
  default: jest.fn(),
  useSigner: () => null,
  useWalletContext: () => null,
}))
const mockPolicyGuardDelay = jest.fn()
jest.mock('@/features/policy-guard/public/hooks/usePolicyGuardDelay', () => ({
  ...jest.requireActual('@/features/policy-guard/public/hooks/usePolicyGuardDelay'),
  usePolicyGuardDelay: (...args: unknown[]) => mockPolicyGuardDelay(...args),
}))
jest.mock('../../hooks/useSaveAllowlistConfiguration', () => ({ useSaveAllowlistConfiguration: jest.fn() }))
jest.mock('../../hooks/useRecipientAllowlistSafeAccounts', () => ({ useRecipientAllowlistSafeAccounts: jest.fn() }))
jest.mock('../../hooks/useGuardStatus', () => ({ useGuardStatus: jest.fn() }))
jest.mock('../../hooks/useHeldTokenAddresses')
jest.mock('@/hooks/useSpendingLimitTokenOptions', () => ({
  __esModule: true,
  default: jest.fn(),
}))
jest.mock('@/features/safe-shield/public/hooks/useSafeShield', () => ({
  ...jest.requireActual('@/features/safe-shield/public/hooks/useSafeShield'),
  useSafeShieldForAddressPoisoning: jest.fn(),
}))
jest.mock('@/hooks/useAllAddressBooks', () => ({
  ContactSource: { space: 'space', local: 'local' },
  useAddressBookItem: () => undefined,
  useMergedAddressBooks: () => ({
    list: [],
    has: (address: string) => address === RECIPIENT,
    get: (address: string) => ({ [RECIPIENT]: { name: 'Alice', address }, [TOM]: { name: 'Tom', address } })[address],
  }),
  useSafeNameResolver: () => mockResolveName,
}))
jest.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({ children }: { children: ReactNode }) => (
    <SafeScopeContext.Provider value={scopeValue}>{children}</SafeScopeContext.Provider>
  ),
}))
jest.mock('@/components/tx-flow/TxFlowStep', () => ({
  TxFlowStep: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: ({
    title,
    children,
    onSubmit,
    withDecodedData,
    withMultisend,
  }: {
    title?: string
    children?: ReactNode
    onSubmit: () => void
    withDecodedData?: boolean
    withMultisend?: boolean
  }) => (
    <div
      data-testid="review-transaction"
      data-title={title}
      data-with-decoded-data={String(withDecodedData)}
      data-with-multisend={String(withMultisend)}
    >
      {children}
      <button onClick={() => onSubmit()}>continue</button>
    </div>
  ),
}))
jest.mock('@/components/tx/ReviewTransactionV2/ReviewTransactionSkeleton', () => ({
  __esModule: true,
  default: () => <div data-testid="review-skeleton" />,
}))

const mockBuild = useBuildAllowlistTransaction as jest.MockedFunction<typeof useBuildAllowlistTransaction>
const mockSave = jest.fn()
const mockUseSave = useSaveAllowlistConfiguration as jest.MockedFunction<typeof useSaveAllowlistConfiguration>
const mockUseAccounts = useRecipientAllowlistSafeAccounts as jest.MockedFunction<
  typeof useRecipientAllowlistSafeAccounts
>
const mockUseOptions = useSpendingLimitTokenOptions as jest.MockedFunction<typeof useSpendingLimitTokenOptions>

const option: SafeAccountOption = {
  id: SCOPE_KEY,
  chainId: SEPOLIA,
  address: SAFE,
  name: 'Treasury',
  eligibility: 'signer',
  chain: { chainId: SEPOLIA, chainName: 'Sepolia', chainLogoUri: null, shortName: 'sep' },
}

const scopeValue = {
  scope: {
    chainId: SEPOLIA,
    safeAddress: SAFE,
    scopeKey: SCOPE_KEY,
    safeLoaded: true,
    safeLoading: false,
  },
  setScope: jest.fn(),
  clearScope: jest.fn(),
}

const rules = [
  { tokenAddress: ZERO_ADDRESS, recipients: [RECIPIENT] },
  { tokenAddress: USDC, recipients: [RECIPIENT, OTHER] },
]

const recipients: AllowlistFormRecipient[] = [RECIPIENT, OTHER].map((address) => ({ address }))

const safeTxContext = (overrides: Partial<SafeTxContextParams> = {}): SafeTxContextParams =>
  ({ setSafeTx: jest.fn(), setSafeTxError: jest.fn(), ...overrides }) as unknown as SafeTxContextParams

const onSubmit = jest.fn()

const setIsSubmitLoading = jest.fn()
const setIsSubmitDisabled = jest.fn()

const renderReview = (
  safeTxOverrides: Partial<SafeTxContextParams> = {},
  flowRecipients = recipients,
  flowData: Partial<RecipientAllowlistFlowData> = { rules },
  scope = scopeValue,
) =>
  render(
    <SafeScopeContext.Provider value={scope}>
      <TxFlowContext.Provider
        value={
          {
            ...initialContext,
            data: { entries: [createAllowlistEntry(undefined, flowRecipients)], ...flowData },
            setIsSubmitLoading,
            setIsSubmitDisabled,
          } as unknown as TxFlowContextType
        }
      >
        <SafeTxContext.Provider value={safeTxContext(safeTxOverrides)}>
          <ReviewRecipientAllowlist onSubmit={onSubmit}>
            <div data-testid="flow-children" />
          </ReviewRecipientAllowlist>
        </SafeTxContext.Provider>
      </TxFlowContext.Provider>
    </SafeScopeContext.Provider>,
  )

const configurations = buildAllowlistConfigurations(SEPOLIA, rules)
const guardAddress = getPolicyGuardAddress(SEPOLIA)!

const setupFor = (guardState: PolicyGuardState, input = configurations) =>
  createAllowlistSetupTxs({ chainId: SEPOLIA, safeAddress: SAFE, guardAddress, guardState, configurations: input })

const built = (guardState?: PolicyGuardState) => {
  if (!guardState) return mockBuild.mockReturnValue({})
  const setup = setupFor(guardState)
  return mockBuild.mockReturnValue({
    guardState,
    configurations: setup.configurations,
    root: setup.root,
    txs: setup.txs,
  })
}

const mockOwners = (owners: string[], threshold = 2) =>
  mockSafeInfo({ address: { value: SAFE }, chainId: SEPOLIA, owners: owners.map((value) => ({ value })), threshold })

const mockGuardDelay = (delay = POLICY_GUARD_DELAY_SECONDS) => mockPolicyGuardDelay.mockReturnValue(delay)

const actionLabels = () => screen.getAllByTestId('action-item').map((item) => item.textContent)

beforeEach(() => {
  jest.clearAllMocks()
  mockGuardDelay()
  mockSave.mockResolvedValue(true)
  mockOwners([WALLET, TOM, PRIYA])
  mockWallet({ address: WALLET })
  mockUseSave.mockReturnValue({ save: mockSave, isSaving: false })
  jest.spyOn(useChainsModule, 'useChain').mockReturnValue(chainBuilder().with({ chainId: SEPOLIA }).build())
  mockUseAccounts.mockReturnValue({
    accounts: groupSafeAccounts([option]),
    isLoading: false,
    isError: false,
    hasWallet: true,
    signersOnly: false,
    refetch: jest.fn(),
    hasSelectableAccount: true,
  })
  mockUseOptions.mockReturnValue({
    options: [
      { address: ZERO_ADDRESS, symbol: 'ETH', name: 'Ether', decimals: 18, group: 'held' },
      { address: USDC, symbol: 'USDC', name: 'USD Coin', decimals: 6, group: 'held' },
    ],
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
    isPopularLoading: false,
    isPopularError: false,
    refetchPopular: jest.fn(),
    identityKey: SCOPE_KEY,
  })
})

describe('ReviewRecipientAllowlist', () => {
  describe('when the Safe has a fallback handler', () => {
    const withFallbackHandler = (fallbackHandler: string) =>
      ({
        ...scopeValue,
        scope: { ...scopeValue.scope, safe: { fallbackHandler: { value: fallbackHandler } } },
      }) as unknown as typeof scopeValue

    it('should, when a first setup replaces a handler from an unknown third party, warn and show that handler', () => {
      const unknownHandler = checksumAddress(faker.finance.ethereumAddress())
      built({ status: 'none' })

      renderReview({}, recipients, { rules }, withFallbackHandler(unknownHandler))

      expect(screen.getByTestId('unknown-fallback-handler-warning')).toHaveTextContent(unknownHandler)
    })

    it('should, when the handler is an official Safe deployment, not warn', () => {
      built({ status: 'none' })

      renderReview({}, recipients, { rules }, withFallbackHandler(getDefaultFallbackHandlerAddress(SEPOLIA, '1.4.1')!))

      expect(screen.queryByTestId('unknown-fallback-handler-warning')).not.toBeInTheDocument()
    })

    it('should, when the guard is already set and the setup keeps the handler, not warn', () => {
      built({ status: 'known', guardAddress })

      renderReview({}, recipients, { rules }, withFallbackHandler(checksumAddress(faker.finance.ethereumAddress())))

      expect(screen.queryByTestId('unknown-fallback-handler-warning')).not.toBeInTheDocument()
    })
  })

  it('shows the skeleton until the guard state is known', () => {
    built()
    renderReview()

    expect(screen.getByTestId('review-skeleton')).toBeInTheDocument()
    expect(screen.queryByTestId('review-transaction')).not.toBeInTheDocument()
  })

  it('still renders the review so the build error shows', () => {
    built()
    renderReview({ safeTxError: new Error('boom') })

    expect(screen.getByTestId('review-transaction')).toBeInTheDocument()
    expect(screen.queryByTestId('review-skeleton')).not.toBeInTheDocument()
    expect(screen.queryByTestId('allowlist-review-summary')).not.toBeInTheDocument()
  })

  it('hides the generic decoded data and action list, since it lists the setup calls itself', () => {
    built({ status: 'partial', missingSlot: 'module', guardAddress })
    renderReview()

    const review = screen.getByTestId('review-transaction')
    expect(review).toHaveAttribute('data-with-decoded-data', 'false')
    expect(review).toHaveAttribute('data-with-multisend', 'false')
  })

  it('should show the details under Confirm policy without a summary banner, when creating an allowlist', () => {
    built({ status: 'none' })
    renderReview()

    expect(screen.getByTestId('review-transaction')).toHaveAttribute('data-title', 'Confirm policy')
    expect(screen.getByTestId('allowlist-review-summary')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('should, when creating, show the account, then each token on its own card with only its own recipients', () => {
    built({ status: 'none' })
    renderReview()

    const summary = within(screen.getByTestId('allowlist-review-summary'))
    expect(summary.getByText('Applies to')).toBeInTheDocument()
    expect(summary.getByText('Treasury')).toBeInTheDocument()
    const eth = within(screen.getByTestId(`allowlist-review-rule-${ZERO_ADDRESS}`))
    expect(eth.getByText('ETH')).toBeInTheDocument()
    expect(eth.getByText('Allowed recipients (1)')).toBeInTheDocument()
    expect(eth.getByText('Alice')).toBeInTheDocument()
    expect(eth.getByLabelText('In your address book')).toBeInTheDocument()
    expect(eth.queryByText(shortenAddress(OTHER))).not.toBeInTheDocument()
    const usdc = within(screen.getByTestId(`allowlist-review-rule-${USDC}`))
    expect(usdc.getByText('USDC')).toBeInTheDocument()
    expect(usdc.getByText('Allowed recipients (2)')).toBeInTheDocument()
    expect(usdc.getByText('Alice')).toBeInTheDocument()
    expect(usdc.getByText(shortenAddress(OTHER))).toBeInTheDocument()
    expect(screen.getByTestId('flow-children')).toBeInTheDocument()
  })

  it('should, when creating, lay out the recipients of every token in two equal columns', () => {
    built({ status: 'none' })
    renderReview()

    const grids = screen.getAllByTestId('allowlist-review-recipients')
    expect(grids).toHaveLength(2)
    grids.forEach((grid) => expect(grid).toHaveClass('grid-cols-2', 'gap-x-4'))
  })

  it('names the other owners who sign next', () => {
    built({ status: 'none' })
    mockWallet({ address: WALLET })
    mockOwners([WALLET, TOM, PRIYA], 2)
    renderReview()

    expect(screen.getByTestId('allowlist-next-signers')).toHaveTextContent(
      `Tom and ${shortenAddress(PRIYA)} will be asked to sign next. Nothing changes until it's executed.`,
    )
  })

  it('hides the signer line on a threshold-1 Safe', () => {
    built({ status: 'none' })
    mockOwners([WALLET, TOM, PRIYA], 1)
    renderReview()

    expect(screen.queryByTestId('allowlist-next-signers')).not.toBeInTheDocument()
  })

  it('hides the signer line when there are no other owners', () => {
    built({ status: 'none' })
    mockOwners([WALLET])
    renderReview()

    expect(screen.queryByTestId('allowlist-next-signers')).not.toBeInTheDocument()
  })

  it('should, when a picked token is on no token list, show it by the symbol and logo picked in step 1', () => {
    const custom = checksumAddress(faker.finance.ethereumAddress())
    built({ status: 'none' })
    renderReview({}, recipients, {
      rules: [{ tokenAddress: custom, recipients: [RECIPIENT] }],
      entries: [createAllowlistEntry({ address: custom, symbol: 'SAFE', logoUri: 'https://safe.png' }, recipients)],
    })

    const token = within(screen.getByTestId('allowlist-review-summary')).getByTestId(`allowlist-review-token-${custom}`)
    expect(within(token).getByText('SAFE')).toBeInTheDocument()
    expect(within(token).getByTitle('SAFE').getAttribute('srcdoc')).toContain('https://safe.png')
  })

  it('shows a recipient name typed in step 1 in the summary and the rule rows', () => {
    built({ status: 'none' })
    renderReview({}, [{ address: RECIPIENT }, { address: OTHER, name: 'Payroll' }])

    expect(within(screen.getByTestId('allowlist-review-summary')).getByText('Payroll')).toBeInTheDocument()

    fireEvent.click(screen.getAllByTestId('action-item')[0])

    const [, tokenRule] = screen.getAllByTestId('allowlist-rule')
    expect(within(tokenRule).getByText('Payroll')).toBeInTheDocument()
  })

  it.each([
    [{ status: 'none' }, ['SafePolicyGuard: configureImmediately', 'setGuard', 'setModuleGuard', 'setFallbackHandler']],
    [{ status: 'known', guardAddress }, ['SafePolicyGuard: requestConfiguration']],
    [
      { status: 'partial', missingSlot: 'transaction', guardAddress },
      ['SafePolicyGuard: requestConfiguration', 'setGuard'],
    ],
    [
      { status: 'partial', missingSlot: 'module', guardAddress },
      ['SafePolicyGuard: requestConfiguration', 'setModuleGuard'],
    ],
  ] as const)('lists the actions the transaction contains for %j', (guardState, labels) => {
    built(guardState)
    renderReview()

    expect(actionLabels()).toEqual(labels.map((label, index) => `${index + 1}${label}`))
  })

  const expandFirstSetupRules = () => {
    built({ status: 'none' })
    renderReview()
    fireEvent.click(screen.getAllByTestId('action-item')[0])
    const rules = screen.getAllByTestId('allowlist-rule')
    const [native, token, ...defaults] = rules
    const [reject, callFallback, delegateCallFallback] = defaults.slice(-3)
    return { rules, native, token, batches: defaults.slice(0, -3), reject, callFallback, delegateCallFallback }
  }

  it("should, when a first setup's rules are expanded, number every rule the setup sets", () => {
    const { rules } = expandFirstSetupRules()

    const count = setupFor({ status: 'none' }).configurations.length
    expect(rules.map((rule) => within(rule).getByText(/^Rule \d+ of \d+$/).textContent)).toEqual(
      Array.from({ length: count }, (_, index) => `Rule ${index + 1} of ${count}`),
    )
  })

  it("should, when a first setup's rules are expanded, show the native rule as native transfers without a recipient list", () => {
    const { native } = expandFirstSetupRules()

    expect(within(native).getByText('Native transfers')).toBeInTheDocument()
    expect(within(native).queryByText('Allowed recipients')).not.toBeInTheDocument()
  })

  it("should, when a first setup's rules are expanded, show the token rule as a token withdraw allowlist with its recipients", () => {
    const { token } = expandFirstSetupRules()

    expect(within(token).getByText('Token withdraw allowlist')).toBeInTheDocument()
    expect(within(token).getByText('Allowed recipients')).toBeInTheDocument()
  })

  it("should, when a first setup's rules are expanded, show every MultiSend binding as batched transactions", () => {
    const { batches } = expandFirstSetupRules()

    expect(batches).not.toHaveLength(0)
    batches.forEach((rule) => expect(within(rule).getByText('Batched transactions')).toBeInTheDocument())
  })

  it("should, when a first setup's rules are expanded, show the reject rule on this Safe account", () => {
    const { reject } = expandFirstSetupRules()

    expect(within(reject).getByText('Reject transactions')).toBeInTheDocument()
    expect(within(reject).getByText('This Safe account')).toBeInTheDocument()
  })

  it.each([
    ['CALL', 'callFallback'],
    ['DELEGATECALL', 'delegateCallFallback'],
  ] as const)(
    "should, when a first setup's rules are expanded, show the %s fallback as blocking everything else on any address",
    (_, fallback) => {
      const rule = expandFirstSetupRules()[fallback]

      expect(within(rule).getByText('Block everything else')).toBeInTheDocument()
      expect(within(rule).getByText('Any address')).toBeInTheDocument()
      expect(within(rule).queryByText('ETH')).not.toBeInTheDocument()
    },
  )

  it("should, when a first setup's rules are expanded, mark the DELEGATECALL fallback as a delegate call", () => {
    const { delegateCallFallback } = expandFirstSetupRules()

    expect(delegateCallFallback).toHaveTextContent('Delegate call')
  })

  it("should, when a first setup's rules are expanded, not mark the CALL fallback as a delegate call", () => {
    const { callFallback } = expandFirstSetupRules()

    expect(callFallback).not.toHaveTextContent('Delegate call')
  })

  it('names only the catch-all access "Any address", whatever policy a rule binds', () => {
    const installed = setupFor({ status: 'none' }).configurations
    const fallback = installed[installed.length - 1]
    const [, erc20] = configurations
    const allowOnToken = { ...erc20, policy: fallback.policy, data: '0x' }
    const setup = setupFor({ status: 'none' }, [allowOnToken, fallback])
    mockBuild.mockReturnValue({ guardState: { status: 'none' }, configurations: setup.configurations, txs: setup.txs })
    renderReview()

    fireEvent.click(screen.getAllByTestId('action-item')[0])

    const rules = screen.getAllByTestId('allowlist-rule')
    const [tokenRule, fallbackRule] = [rules[0], rules[rules.length - 1]]
    expect(within(tokenRule).queryByText('Any address')).not.toBeInTheDocument()
    expect(within(tokenRule).getByText('USDC')).toBeInTheDocument()
    expect(within(fallbackRule).getByText('Any address')).toBeInTheDocument()
  })

  it('should, when the first setup installs the guard, say every other action is blocked', () => {
    built({ status: 'none' })
    renderReview()

    expect(within(screen.getByTestId('allowlist-review-summary')).getByText('Every other action')).toBeInTheDocument()
    expect(screen.getByTestId('allowlist-fallback')).toHaveTextContent('Blocked')
  })

  it('should, when the guard is already set, show no fallback row, since nothing new is installed', () => {
    built({ status: 'known', guardAddress })
    renderReview()

    expect(screen.queryByText('Every other action')).not.toBeInTheDocument()
  })

  it('lists the recipients encoded in the configuration, not the form rules', () => {
    const [native, erc20] = configurations
    const encodedOnlyOther = { ...erc20, data: encodeErc20TransferPolicyData([OTHER]) }
    mockBuild.mockReturnValue({
      guardState: { status: 'none' },
      configurations: [native, encodedOnlyOther],
      txs: setupFor({ status: 'none' }, [native, encodedOnlyOther]).txs,
    })
    renderReview()

    fireEvent.click(screen.getAllByTestId('action-item')[0])

    const erc20Rule = screen.getAllByTestId('allowlist-rule')[1]
    expect(erc20Rule).toHaveTextContent(OTHER)
    expect(erc20Rule).not.toHaveTextContent(RECIPIENT)
  })

  it('should, when the configurations in memory differ from the signed first setup, list the rules its calldata configures', () => {
    const [native, erc20] = configurations
    const signed = [native, { ...erc20, data: encodeErc20TransferPolicyData([OTHER]) }]
    mockBuild.mockReturnValue({
      guardState: { status: 'none' },
      configurations: setupFor({ status: 'none' }).configurations,
      txs: setupFor({ status: 'none' }, signed).txs,
    })
    renderReview()

    fireEvent.click(screen.getAllByTestId('action-item')[0])

    const erc20Rule = screen.getAllByTestId('allowlist-rule')[1]
    expect(erc20Rule).toHaveTextContent(OTHER)
    expect(erc20Rule).not.toHaveTextContent(RECIPIENT)
  })

  it('should, when the signed request commits to another root than the configurations in memory, list no rules', () => {
    const guardState: PolicyGuardState = { status: 'known', guardAddress }
    const { configurations: inMemory, root } = setupFor(guardState)
    const signed = setupFor(guardState, [configurations[0]])
    mockBuild.mockReturnValue({ guardState, configurations: inMemory, root, txs: signed.txs })
    renderReview()

    fireEvent.click(screen.getAllByTestId('action-item')[0])

    expect(screen.queryByTestId('allowlist-rule')).not.toBeInTheDocument()
  })

  it('never shows the configuration root or the raw calldata', () => {
    built({ status: 'known', guardAddress })
    renderReview()

    fireEvent.click(screen.getAllByTestId('action-item')[0])

    const {
      root,
      txs: [request],
    } = setupFor({ status: 'known', guardAddress })
    expect(screen.getAllByTestId('allowlist-rule')).toHaveLength(configurations.length)
    expect(document.body.textContent).not.toContain(root)
    expect(document.body.textContent).not.toContain(request.data)
  })

  it('should name the TokenCallbackHandler the first setup sets as fallback handler, when the setter is expanded', () => {
    built({ status: 'none' })
    renderReview()

    fireEvent.click(screen.getAllByTestId('action-item')[3])

    expect(screen.getByText('handler')).toBeInTheDocument()
    expect(screen.getByText('TokenCallbackHandler')).toBeInTheDocument()
  })

  it('shows the guard a setter action sets', () => {
    built({ status: 'partial', missingSlot: 'module', guardAddress })
    renderReview()

    fireEvent.click(screen.getAllByTestId('action-item')[1])

    expect(screen.getByText('moduleGuard')).toBeInTheDocument()
  })

  it.each<[PolicyGuardState]>([[{ status: 'none' }], [{ status: 'known', guardAddress }]])(
    'review submit saves before continuing to sign (%o)',
    async (guardState) => {
      built(guardState)
      renderReview()

      fireEvent.click(screen.getByRole('button', { name: 'continue' }))

      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
      const { configurations: installed, root } = setupFor(guardState)
      expect(mockSave).toHaveBeenCalledWith({ configurations: installed, root })
      expect(mockSave.mock.invocationCallOrder[0]).toBeLessThan(onSubmit.mock.invocationCallOrder[0])
    },
  )

  it('stays on the review and does not sign when the save fails', async () => {
    built({ status: 'none' })
    mockSave.mockResolvedValue(false)
    renderReview()

    fireEvent.click(screen.getByRole('button', { name: 'continue' }))

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('should, when the save is running, mark the submit as loading', () => {
    built({ status: 'none' })
    mockUseSave.mockReturnValue({ save: mockSave, isSaving: true })

    renderReview()

    expect(setIsSubmitLoading).toHaveBeenLastCalledWith(true)
  })

  it('should, when no save runs, not mark the submit as loading', () => {
    built({ status: 'none' })
    mockUseSave.mockReturnValue({ save: mockSave, isSaving: false })

    renderReview()

    expect(setIsSubmitLoading).toHaveBeenLastCalledWith(false)
  })

  it('saves once when Continue is clicked again while the save runs', async () => {
    built({ status: 'none' })
    let finishSave: (saved: boolean) => void = () => {}
    mockSave.mockReturnValue(new Promise<boolean>((resolve) => (finishSave = resolve)))
    renderReview()

    fireEvent.click(screen.getByRole('button', { name: 'continue' }))
    fireEvent.click(screen.getByRole('button', { name: 'continue' }))
    finishSave(true)

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(mockSave).toHaveBeenCalledTimes(1)
  })

  it('disables the submit while the save runs', () => {
    built({ status: 'none' })
    mockUseSave.mockReturnValue({ save: mockSave, isSaving: true })
    renderReview()

    expect(setIsSubmitDisabled).toHaveBeenLastCalledWith(true)
  })

  it('should, when the setup has no configurations yet, disable the submit', () => {
    built()

    renderReview()

    expect(setIsSubmitDisabled).toHaveBeenLastCalledWith(true)
  })

  it('should, when the setup has its configurations, enable the submit', () => {
    built({ status: 'none' })

    renderReview()

    expect(setIsSubmitDisabled).toHaveBeenLastCalledWith(false)
  })

  it('resets the submit loading and disabled state on unmount', () => {
    built({ status: 'none' })
    mockUseSave.mockReturnValue({ save: mockSave, isSaving: true })
    const { unmount } = renderReview()
    setIsSubmitLoading.mockClear()
    setIsSubmitDisabled.mockClear()

    unmount()

    expect(setIsSubmitLoading).toHaveBeenCalledWith(false)
    expect(setIsSubmitDisabled).toHaveBeenCalledWith(false)
  })
})

describe('ReviewRecipientAllowlist when editing a live allowlist', () => {
  const NEWBIE = checksumAddress(faker.finance.ethereumAddress())
  const DAI = checksumAddress(faker.finance.ethereumAddress())
  const GUARD_600 = '0x46d22E0B3DC367b48bc2d64B789ae154b3177a57'
  const token = (address: string, symbol: string, logoUri: string | null = null) => ({
    address,
    symbol,
    decimals: 18,
    logoUri,
  })
  const entry = (entryToken: AllowlistEntry['token'], accounts: string[]): AllowlistEntry => ({
    token: entryToken,
    recipients: accounts.map((account) => ({ account, permission: 'ALWAYS' as const })),
  })
  const baseline = [
    entry(token(USDC, 'USDC'), [RECIPIENT, OTHER]),
    entry(token(DAI, 'DAI', 'https://dai.png'), [RECIPIENT]),
  ]
  const editedRules = [{ tokenAddress: USDC, recipients: [RECIPIENT, NEWBIE] }]
  const editedRecipients: AllowlistFormRecipient[] = [{ address: RECIPIENT }, { address: NEWBIE }]
  const changeSet = buildAllowlistChangeConfigurations(SEPOLIA, toAllowlistRules(baseline), editedRules)
  const guardState: PolicyGuardState = { status: 'known', guardAddress: GUARD_600 }

  const renderEdit = () => {
    const setup = createAllowlistSetupTxs({
      chainId: SEPOLIA,
      safeAddress: SAFE,
      guardAddress: GUARD_600,
      guardState,
      configurations: changeSet,
    })
    mockBuild.mockReturnValue({ guardState, ...setup })
    return renderReview({}, editedRecipients, {
      rules: editedRules,
      baseline,
      baselineGuard: GUARD_600,
    })
  }

  const recipientRow = (tokenAddress: string, address: string) =>
    within(screen.getByTestId(`allowlist-review-rule-${tokenAddress}`)).getByTestId(
      `allowlist-review-recipient-${address}`,
    )
  const tokenItem = (address: string) =>
    within(screen.getByTestId('allowlist-review-summary')).getByTestId(`allowlist-review-token-${address}`)

  it('builds the edit from the live rules on the guard holding them', () => {
    renderEdit()

    expect(mockBuild).toHaveBeenCalledWith(editedRules, toAllowlistRules(baseline), GUARD_600)
  })

  it('should, when editing, mark on its token an added pair Added and a removed one Removed and faded, counting the kept ones', () => {
    renderEdit()

    expect(within(recipientRow(USDC, NEWBIE)).getByText('Added')).toBeInTheDocument()
    expect(within(recipientRow(USDC, RECIPIENT)).queryByText(/Added|Removed/)).not.toBeInTheDocument()
    const removed = recipientRow(USDC, OTHER)
    expect(within(removed).getByText('Removed')).toBeInTheDocument()
    expect(within(removed).getByText(shortenAddress(OTHER)).closest('.opacity-50')).not.toBeNull()
    expect(
      within(screen.getByTestId(`allowlist-review-rule-${USDC}`)).getByText('Allowed recipients (2)'),
    ).toBeInTheDocument()
  })

  it('should, when editing, mark every recipient of a removed token Removed and count none', () => {
    renderEdit()

    expect(within(recipientRow(DAI, RECIPIENT)).getByText('Removed')).toBeInTheDocument()
    expect(
      within(screen.getByTestId(`allowlist-review-rule-${DAI}`)).getByText('Allowed recipients (0)'),
    ).toBeInTheDocument()
  })

  it('should, when a recipient keeps one token and loses another, mark only the lost pair', () => {
    const kept = [entry(token(USDC, 'USDC'), [RECIPIENT, OTHER]), entry(token(DAI, 'DAI'), [RECIPIENT, OTHER])]
    const rules = [
      { tokenAddress: USDC, recipients: [RECIPIENT, OTHER] },
      { tokenAddress: DAI, recipients: [RECIPIENT] },
    ]
    mockBuild.mockReturnValue({ guardState, ...setupFor(guardState) })
    renderReview({}, recipients, { rules, baseline: kept, baselineGuard: GUARD_600 })

    expect(within(recipientRow(USDC, OTHER)).queryByText(/Added|Removed/)).not.toBeInTheDocument()
    expect(within(recipientRow(DAI, OTHER)).getByText('Removed')).toBeInTheDocument()
    expect(within(tokenItem(DAI)).queryByText(/Added|Removed/)).not.toBeInTheDocument()
  })

  it('should, when a token is added, mark it and each of its recipients Added', () => {
    const rules = [
      ...editedRules,
      { tokenAddress: DAI, recipients: [RECIPIENT] },
      { tokenAddress: ZERO_ADDRESS, recipients: [OTHER] },
    ]
    mockBuild.mockReturnValue({ guardState, ...setupFor(guardState) })
    renderReview({}, recipients, { rules, baseline, baselineGuard: GUARD_600 })

    expect(within(tokenItem(ZERO_ADDRESS)).getByText('Added')).toBeInTheDocument()
    expect(within(recipientRow(ZERO_ADDRESS, OTHER)).getByText('Added')).toBeInTheDocument()
  })

  it('should, when editing, lay the recipients out in content-sized columns, so a badge never overlaps the next address', () => {
    renderEdit()

    screen
      .getAllByTestId('allowlist-review-recipients')
      .forEach((grid) => expect(grid).toHaveClass('grid-cols-[max-content_minmax(0,1fr)]', 'gap-x-8'))
  })

  it('shows a removed token the Safe no longer holds by its live symbol and logo', () => {
    renderEdit()

    const removed = tokenItem(DAI)
    expect(within(removed).getByText('Removed')).toBeInTheDocument()
    expect(within(removed).getByText('DAI')).toHaveClass('text-muted-foreground', 'opacity-50')
    expect(within(removed).getByTitle('DAI').getAttribute('srcdoc')).toContain('https://dai.png')
    expect(within(tokenItem(USDC)).queryByText(/Added|Removed/)).not.toBeInTheDocument()
  })

  it('should show the edit summary as info, naming the Safe, when editing an allowlist', () => {
    renderEdit()

    expect(screen.getByRole('status')).toHaveTextContent("You're editing the allowlist on Treasury on Sepolia.")
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('describes the wait with the delay of the installed guard', () => {
    mockGuardDelay(600)
    renderEdit()

    expect(mockPolicyGuardDelay).toHaveBeenCalledWith(SEPOLIA, GUARD_600)
    const summary = screen.getByRole('status')
    expect(summary).toHaveTextContent(/This starts a 10-minute wait/)
    expect(within(summary).getByTestId('tooltip-content')).toHaveTextContent(
      'Any signer can cancel the change before it applies.',
    )
  })

  it('lists the revoked recipients and the deleted rule in the request', () => {
    renderEdit()

    expect(actionLabels()).toEqual(['1SafePolicyGuard: requestConfiguration'])
    fireEvent.click(screen.getAllByTestId('action-item')[0])

    const rows = screen.getAllByTestId('allowlist-rule')
    expect(rows).toHaveLength(changeSet.length)
    expect(rows.filter((row) => within(row).queryByText(RULE_REVOKED_RECIPIENTS_LABEL))).toHaveLength(2)
    expect(rows.filter((row) => within(row).queryByText(POLICY_LABELS.removal))).toHaveLength(1)
  })

  it('saves only the change set before continuing to sign', async () => {
    renderEdit()

    fireEvent.click(screen.getByRole('button', { name: 'continue' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(mockSave).toHaveBeenCalledWith({ configurations: changeSet, root: getConfigurationRoot(changeSet) })
  })
})

describe('RecipientAllowlistFlow review round trip', () => {
  it('should, when Back is clicked on the review, return to the form with the picked token and recipient kept', async () => {
    built({ status: 'none' })
    ;(useGuardStatus as jest.Mock).mockReturnValue({ guard: { status: 'none' }, retry: jest.fn() })
    ;(useHeldTokenAddresses as jest.Mock).mockReturnValue({
      ...mockUseOptions(),
      addresses: [ZERO_ADDRESS],
    })

    render(<RecipientAllowlistFlow />)

    fireEvent.change(screen.getByRole('combobox', { name: 'Search tokens by name or address' }), {
      target: { value: 'ETH' },
    })
    fireEvent.click(screen.getByRole('option', { name: /ETH/ }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Search contacts or paste an address' }), {
      target: { value: RECIPIENT },
    })
    fireEvent.click(screen.getByRole('option', { name: /New recipient/ }))
    fireEvent.click(screen.getByTestId('next-btn'))

    expect(await screen.findByTestId('allowlist-review-summary')).toHaveTextContent('Alice')

    fireEvent.click(screen.getByRole('button', { name: /^back$/i }))

    const card = await screen.findByTestId('allowlist-token-card')
    expect(card).toHaveTextContent('Alice')
    expect(within(card).getByRole('button', { name: 'Allow ETH' })).toHaveAttribute('aria-pressed', 'true')
  })
})
