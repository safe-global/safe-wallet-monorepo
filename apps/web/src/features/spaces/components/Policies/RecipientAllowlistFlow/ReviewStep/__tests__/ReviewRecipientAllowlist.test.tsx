import { cloneElement, type ReactElement, type ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { fireEvent, render, screen, within } from '@/tests/test-utils'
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
import { useAllowlistRequestLimit } from '../../hooks/useAllowlistRequestLimit'
import useHeldTokenAddresses from '../../hooks/useHeldTokenAddresses'
import useSpendingLimitTokenOptions from '@/hooks/useSpendingLimitTokenOptions'
import { useBuildAllowlistTransaction } from '../useBuildAllowlistTransaction'
import { toAllowlistRules } from '../../utils/allowlistEdit'
import { pasteRecipient, pickToken } from '../../CreateStep/allowlistForm.testData'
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
jest.mock('../../hooks/useRecipientAllowlistSafeAccounts', () => ({ useRecipientAllowlistSafeAccounts: jest.fn() }))
jest.mock('../../hooks/useGuardStatus', () => ({ useGuardStatus: jest.fn() }))
jest.mock('../../hooks/useAllowlistRequestLimit', () => ({ useAllowlistRequestLimit: jest.fn() }))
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

const onNext = jest.fn()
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
            onNext,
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
const SETTER_DELETES = 3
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
    requests: setup.requests,
  })
}

const mockOwners = (owners: string[], threshold = 2) =>
  mockSafeInfo({ address: { value: SAFE }, chainId: SEPOLIA, owners: owners.map((value) => ({ value })), threshold })

const mockGuardDelay = (delay = POLICY_GUARD_DELAY_SECONDS) => mockPolicyGuardDelay.mockReturnValue(delay)

const actionLabels = () => screen.getAllByTestId('action-item').map((item) => item.textContent)

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(useAllowlistRequestLimit).mockReturnValue({ status: 'available' })
  mockGuardDelay()
  mockOwners([WALLET, TOM, PRIYA])
  mockWallet({ address: WALLET })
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

  it('should, when creating an allowlist, show the details under Confirm policy without a summary banner', () => {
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

    const tokenRule = screen.getAllByTestId('allowlist-rule')[SETTER_DELETES + 1]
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
    const setterDeletes = rules.slice(0, SETTER_DELETES)
    const [native, token, ...defaults] = rules.slice(SETTER_DELETES)
    const [reject, callFallback, delegateCallFallback] = defaults.slice(-3)
    return {
      rules,
      setterDeletes,
      native,
      token,
      batches: defaults.slice(0, -3),
      reject,
      callFallback,
      delegateCallFallback,
    }
  }

  it("should, when a first setup's rules are expanded, number every rule the setup sets", () => {
    const { rules } = expandFirstSetupRules()

    const count = setupFor({ status: 'none' }).configurations.length
    expect(rules.map((rule) => within(rule).getByText(/^Rule \d+ of \d+$/).textContent)).toEqual(
      Array.from({ length: count }, (_, index) => `Rule ${index + 1} of ${count}`),
    )
  })

  it("should, when a first setup's rules are expanded, show the deletes of the setGuard, setModuleGuard and setFallbackHandler rules first", () => {
    const { setterDeletes } = expandFirstSetupRules()

    expect(setterDeletes.map((rule) => within(rule).getByTestId('tx-hexData').textContent)).toEqual([
      expect.stringContaining('0xe19a9dd9'),
      expect.stringContaining('0xe068df37'),
      expect.stringContaining('0xf08a0323'),
    ])
    setterDeletes.forEach((rule) => {
      expect(within(rule).getByText(POLICY_LABELS.removal)).toBeInTheDocument()
      expect(within(rule).getByText('This Safe account')).toBeInTheDocument()
    })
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
    const [tokenRule, fallbackRule] = [rules[SETTER_DELETES], rules[rules.length - 1]]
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
      configurations: [encodedOnlyOther, native],
      txs: setupFor({ status: 'none' }, [encodedOnlyOther, native]).txs,
    })
    renderReview()

    fireEvent.click(screen.getAllByTestId('action-item')[0])

    const erc20Rule = screen.getAllByTestId('allowlist-rule')[SETTER_DELETES]
    expect(erc20Rule).toHaveTextContent(OTHER)
    expect(erc20Rule).not.toHaveTextContent(RECIPIENT)
  })

  it('should, when the configurations in memory differ from the signed first setup, list the rules its calldata configures', () => {
    const [native, erc20] = configurations
    const signed = [{ ...erc20, data: encodeErc20TransferPolicyData([OTHER]) }, native]
    mockBuild.mockReturnValue({
      guardState: { status: 'none' },
      configurations: setupFor({ status: 'none' }).configurations,
      txs: setupFor({ status: 'none' }, signed).txs,
    })
    renderReview()

    fireEvent.click(screen.getAllByTestId('action-item')[0])

    const erc20Rule = screen.getAllByTestId('allowlist-rule')[SETTER_DELETES]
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

  it('should, when the setter is expanded, name the TokenCallbackHandler the first setup sets as fallback handler', () => {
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

  it.each<PolicyGuardState>([
    { status: 'known', guardAddress },
    { status: 'partial', missingSlot: 'module', guardAddress },
  ])(
    'should, on continue with the guard $status, hand the request over for storing once it is signed',
    (guardState) => {
      built(guardState)
      renderReview()

      fireEvent.click(screen.getByRole('button', { name: 'continue' }))

      const { configurations: requested, root } = setupFor(guardState)
      expect(onNext).toHaveBeenCalledWith(
        expect.objectContaining({ rules, configurationRequests: [{ configurations: requested, root }] }),
      )
    },
  )

  it('should, on continue with a first setup, hand over no request to store', () => {
    built({ status: 'none' })
    renderReview()

    fireEvent.click(screen.getByRole('button', { name: 'continue' }))

    expect(onNext).toHaveBeenCalledWith(expect.objectContaining({ configurationRequests: [] }))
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

  describe('at the Workspace limit of stored requests', () => {
    it('should, when the Workspace has reached it, say so with its limit and keep the submit disabled', () => {
      jest.mocked(useAllowlistRequestLimit).mockReturnValue({ status: 'reached', limit: 10_000 })
      built({ status: 'none' })
      renderReview()

      fireEvent.click(screen.getByRole('button', { name: 'continue' }))

      expect(screen.getByTestId('allowlist-request-limit-reached')).toHaveTextContent(
        'This Workspace has reached its limit of allowlist changesA Workspace can store up to 10,000 allowlist changes.',
      )
      expect(setIsSubmitDisabled).toHaveBeenLastCalledWith(true)
      expect(onNext).not.toHaveBeenCalled()
    })

    it('should, when the limit cannot be checked, say so and keep the submit disabled', () => {
      jest.mocked(useAllowlistRequestLimit).mockReturnValue({ status: 'error' })
      built({ status: 'none' })
      renderReview()

      fireEvent.click(screen.getByRole('button', { name: 'continue' }))

      expect(screen.getByTestId('allowlist-request-limit-error')).toBeInTheDocument()
      expect(setIsSubmitDisabled).toHaveBeenLastCalledWith(true)
      expect(onNext).not.toHaveBeenCalled()
    })

    it('should, while the limit is being checked, keep the submit disabled without an alert', () => {
      jest.mocked(useAllowlistRequestLimit).mockReturnValue({ status: 'loading' })
      built({ status: 'none' })
      renderReview()

      expect(setIsSubmitDisabled).toHaveBeenLastCalledWith(true)
      expect(screen.queryByTestId('allowlist-request-limit-reached')).not.toBeInTheDocument()
      expect(screen.queryByTestId('allowlist-request-limit-error')).not.toBeInTheDocument()
    })
  })

  it('resets the disabled submit on unmount', () => {
    built()
    const { unmount } = renderReview()
    setIsSubmitDisabled.mockClear()

    unmount()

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

  it('should, when editing an allowlist, show the edit summary as info, naming the Safe', () => {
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

  it('hands over only the change set for storing', () => {
    renderEdit()

    fireEvent.click(screen.getByRole('button', { name: 'continue' }))

    expect(onNext).toHaveBeenCalledWith(
      expect.objectContaining({
        configurationRequests: [{ configurations: changeSet, root: getConfigurationRoot(changeSet) }],
      }),
    )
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

    pickToken('ETH')
    pasteRecipient(RECIPIENT)
    fireEvent.click(screen.getByTestId('next-btn'))

    expect(await screen.findByTestId('allowlist-review-summary')).toHaveTextContent('Alice')

    fireEvent.click(screen.getByRole('button', { name: /^back$/i }))

    const card = await screen.findByTestId('allowlist-token-card')
    expect(card).toHaveTextContent('Alice')
    expect(within(card).getByRole('button', { name: 'Allow ETH' })).toHaveAttribute('aria-pressed', 'true')
  })
})
