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
  SAFE_SETTER_LABELS,
  SAFE_SETTER_RULE_DESCRIPTIONS,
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
import { TWAP_FALLBACK_HANDLER } from '@/features/swap/public/utils'
import { SAFE_SETTER_SELECTORS } from '@/features/policy-guard/public/services/guardExit'
import { POLICY_GUARD_DELAY_SECONDS } from '@safe-global/utils/features/policy-guard/constants'
import { mockSafeInfo, mockWallet } from '@/tests/mocks/hooks'
import { groupSafeAccounts } from '../../../SafeAccountSelector/utils'
import { useRecipientAllowlistSafeAccounts } from '../../hooks/useRecipientAllowlistSafeAccounts'
import { useGuardStatus } from '../../hooks/useGuardStatus'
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
const mockPolicyGuardDelayRead = jest.fn()
jest.mock('@/features/policy-guard/public/hooks/usePolicyGuardDelayRead', () => ({
  usePolicyGuardDelayRead: (...args: unknown[]) => mockPolicyGuardDelayRead(...args),
}))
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
  if (!guardState) {
    return mockBuild.mockReturnValue({})
  }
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
  mockGuardDelay()
  mockPolicyGuardDelayRead.mockImplementation((_, guard?: string) => ({
    delaySeconds: guard ? 86_400 : undefined,
    isError: false,
  }))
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

      expect(screen.getByTestId('replaced-fallback-handler-warning')).toHaveTextContent(shortenAddress(unknownHandler))
    })

    it("should, when a first setup replaces CoW's TWAP handler, warn and show that handler", () => {
      built({ status: 'none' })

      renderReview({}, recipients, { rules }, withFallbackHandler(TWAP_FALLBACK_HANDLER))

      expect(screen.getByTestId('replaced-fallback-handler-warning')).toHaveTextContent(
        shortenAddress(TWAP_FALLBACK_HANDLER),
      )
    })

    it('should, when a first setup replaces a handler, link that handler to the block explorer of the chain', () => {
      const handler = checksumAddress(faker.finance.ethereumAddress())
      const sepolia = chainBuilder()
        .with({
          chainId: SEPOLIA,
          blockExplorerUriTemplate: {
            address: 'https://sepolia.etherscan.io/address/{{address}}',
            txHash: 'https://sepolia.etherscan.io/tx/{{txHash}}',
            api: 'https://api-sepolia.etherscan.io/api',
          },
        })
        .build()
      jest.spyOn(useChainsModule, 'useChain').mockReturnValue(sepolia)
      built({ status: 'none' })

      renderReview({}, recipients, { rules }, withFallbackHandler(handler))

      expect(
        within(screen.getByTestId('replaced-fallback-handler-warning')).getByTestId('explorer-btn'),
      ).toHaveAttribute('href', `https://sepolia.etherscan.io/address/${handler}`)
    })

    it('should, when the handler is the CompatibilityFallbackHandler, not warn', () => {
      built({ status: 'none' })

      renderReview({}, recipients, { rules }, withFallbackHandler(getDefaultFallbackHandlerAddress(SEPOLIA, '1.4.1')!))

      expect(screen.queryByTestId('replaced-fallback-handler-warning')).not.toBeInTheDocument()
    })

    it('should, when the guard is already set and the setup keeps the handler, not warn', () => {
      built({ status: 'known', guardAddress })

      renderReview({}, recipients, { rules }, withFallbackHandler(checksumAddress(faker.finance.ethereumAddress())))

      expect(screen.queryByTestId('replaced-fallback-handler-warning')).not.toBeInTheDocument()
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
    built({ status: 'known', guardAddress })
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

  it('should, when a token is a contract, show its short address under its symbol', () => {
    built({ status: 'none' })
    renderReview()

    const token = within(screen.getByTestId('allowlist-review-summary')).getByTestId(`allowlist-review-token-${USDC}`)
    expect(within(token).getByTestId('allowlist-review-token-address')).toHaveTextContent(shortenAddress(USDC))
  })

  it('should, when the token is the native asset, show no address', () => {
    built({ status: 'none' })
    renderReview()

    const token = within(screen.getByTestId('allowlist-review-summary')).getByTestId(
      `allowlist-review-token-${ZERO_ADDRESS}`,
    )
    expect(token).toHaveTextContent(/^ETH$/)
    expect(within(token).queryByTestId('allowlist-review-token-address')).not.toBeInTheDocument()
  })

  it('should, when creating, lay out the recipients of every token in two equal columns', () => {
    built({ status: 'none' })
    renderReview()

    const grids = screen.getAllByTestId('allowlist-review-recipients')
    expect(grids).toHaveLength(2)
    grids.forEach((grid) => expect(grid).toHaveClass('grid-cols-2', 'gap-x-4'))
  })

  it('should, when creating, say how long later changes wait on the guard that the setup installs', () => {
    built({ status: 'none' })
    renderReview()

    expect(mockPolicyGuardDelayRead).toHaveBeenCalledWith(SEPOLIA, guardAddress)
    expect(screen.getByTestId('allowlist-setup-delay')).toHaveTextContent('waits 1 day before it can be applied')
  })

  it('should, when the guard is already installed, not describe the delay of a setup', () => {
    built({ status: 'known', guardAddress })
    renderReview()

    expect(screen.queryByTestId('allowlist-setup-delay')).not.toBeInTheDocument()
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
  ] as const)('lists the actions the transaction contains for %j', (guardState, labels) => {
    built(guardState)
    renderReview()

    expect(actionLabels()).toEqual(labels.map((label, index) => `${index + 1}${label}`))
  })

  const openContractData = (rule: HTMLElement) => fireEvent.click(within(rule).getByTestId('rule-contract-data'))

  const expandFirstSetupRules = () => {
    built({ status: 'none' })
    renderReview()
    fireEvent.click(screen.getAllByTestId('action-item')[0])
    // The setter deletes lead the signer actions: the setup clears them before it sets anything
    const [native, token, ...rest] = screen.getAllByTestId('allowlist-rule')
    const defaults = rest.slice(SETTER_DELETES)
    const [reject, callFallback, delegateCallFallback] = defaults.slice(-3)
    return {
      setterDeletes: rest.slice(0, SETTER_DELETES),
      native,
      token,
      batches: defaults.slice(0, -3),
      reject,
      callFallback,
      delegateCallFallback,
    }
  }

  it("should, when a first setup's rules are expanded, mark every rule the setup sets as added", () => {
    const { native, token, batches, reject, callFallback, delegateCallFallback } = expandFirstSetupRules()

    const added = [native, token, ...batches, reject, callFallback, delegateCallFallback]
    added.forEach((rule) => {
      expect(within(rule).getAllByTestId('change-marker-added')).not.toHaveLength(0)
      expect(within(rule).queryByTestId('change-marker-removed')).not.toBeInTheDocument()
    })
  })

  it("should, when a first setup's rules are expanded, list the deletes of the setGuard, setModuleGuard and setFallbackHandler rules as removed signer actions", () => {
    const { setterDeletes } = expandFirstSetupRules()
    setterDeletes.forEach(openContractData)

    expect(setterDeletes.map((rule) => within(rule).getByTestId('rule-configuration').textContent)).toEqual(
      SAFE_SETTER_SELECTORS.map((selector) => expect.stringContaining(selector)),
    )
    const titles = [
      SAFE_SETTER_LABELS.setGuard,
      SAFE_SETTER_LABELS.setModuleGuard,
      SAFE_SETTER_LABELS.setFallbackHandler,
    ]
    setterDeletes.forEach((rule, index) => {
      expect(within(rule).getByText(titles[index])).toBeInTheDocument()
      expect(within(rule).getByText(SAFE_SETTER_RULE_DESCRIPTIONS.removed)).toBeInTheDocument()
      expect(within(rule).getByTestId('rule-configuration')).toHaveTextContent(`target${SAFE}`)
      expect(within(rule).getByTestId('change-marker-removed')).toBeInTheDocument()
    })
  })

  it("should, when a first setup's rules are expanded, show the native rule as the native asset with its recipients", () => {
    const { native } = expandFirstSetupRules()

    expect(within(native).getByTestId('allowlist-token')).toHaveTextContent(/^ETH/)
    expect(within(native).getByTestId('allowlist-token')).not.toHaveTextContent('0x')
    expect(within(native).getAllByTestId('allowlist-recipient')).not.toHaveLength(0)
  })

  it("should, when a first setup's rules are expanded, show the token rule as the token with its full address, with its recipients", () => {
    const { token } = expandFirstSetupRules()

    expect(within(token).getByTestId('allowlist-token')).toHaveTextContent(/^USDC/)
    expect(within(token).getByTestId('allowlist-token-address')).toHaveTextContent(USDC)
    expect(within(token).getAllByTestId('allowlist-recipient')).not.toHaveLength(0)
  })

  it("should, when a first setup's rules are expanded, wrap the token's and each recipient's full address instead of cutting it off", () => {
    const { token } = expandFirstSetupRules()

    const wrapped = (address: string) => within(token).getByText(address.slice(2, 6)).closest('.break-all')
    expect(wrapped(USDC)).toHaveTextContent(USDC)
    expect(wrapped(RECIPIENT)).toHaveTextContent(RECIPIENT)
    expect(wrapped(OTHER)).toHaveTextContent(OTHER)
  })

  it("should, when a rule's contract data is opened, list the configuration as the guard stores it, without naming its policy or target", () => {
    const { token } = expandFirstSetupRules()
    const [, erc20] = configurations

    openContractData(token)

    const raw = within(token).getByTestId('rule-configuration')
    expect(raw).toHaveTextContent(`target${erc20.target}`)
    expect(raw).toHaveTextContent(`selector${erc20.selector}`)
    expect(raw).toHaveTextContent(`operation${erc20.operation}`)
    expect(raw).toHaveTextContent(`policy${erc20.policy}`)
    expect(raw).toHaveTextContent('data0x')
    expect(within(raw).queryByText('Token withdraw allowlist')).not.toBeInTheDocument()
    expect(within(raw).queryByText('USDC')).not.toBeInTheDocument()
  })

  it("should, when a first setup's rules are expanded, show every MultiSend binding as batched transactions", () => {
    const { batches } = expandFirstSetupRules()

    expect(batches).not.toHaveLength(0)
    batches.forEach((rule) => expect(within(rule).getByText('Batched transactions')).toBeInTheDocument())
  })

  it("should, when a first setup's rules are expanded, show the reject rule on this Safe account", () => {
    const { reject } = expandFirstSetupRules()

    openContractData(reject)

    expect(within(reject).getByText('Reject transactions')).toBeInTheDocument()
    expect(within(reject).getByTestId('rule-configuration')).toHaveTextContent(`target${SAFE}`)
  })

  it.each([
    ['CALL', 'callFallback'],
    ['DELEGATECALL', 'delegateCallFallback'],
  ] as const)(
    "should, when a first setup's rules are expanded, show the %s fallback as blocking everything else on any address",
    (_, fallback) => {
      const rule = expandFirstSetupRules()[fallback]

      expect(within(rule).getByText('Block everything else')).toBeInTheDocument()
      expect(within(rule).getByText(/^Any address/)).toBeInTheDocument()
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

    const tokenRule = screen.getByText(`USDC · ${erc20.selector}`).closest('[data-testid="allowlist-rule"]')
    expect(tokenRule).not.toHaveTextContent('Any address')
    expect(screen.getAllByText(/^Any address/)).not.toHaveLength(0)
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

    const [erc20Rule] = screen.getAllByTestId('allowlist-rule')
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

    const [erc20Rule] = screen.getAllByTestId('allowlist-rule')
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
    built({ status: 'none' })
    renderReview()

    fireEvent.click(screen.getAllByTestId('action-item')[1])

    expect(screen.getByText('guard')).toBeInTheDocument()
  })

  it('should, on continue with the guard in both slots, hand the request over for storing once it is signed', () => {
    const guardState: PolicyGuardState = { status: 'known', guardAddress }
    built(guardState)
    renderReview()

    fireEvent.click(screen.getByRole('button', { name: 'continue' }))

    const { configurations: requested, root } = setupFor(guardState)
    expect(onNext).toHaveBeenCalledWith(
      expect.objectContaining({ rules, configurationRequests: [{ configurations: requested, root }] }),
    )
  })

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
  const POLICY_GUARD_DELAY_10MIN_EXPIRY_7D = '0x7768b510C8550E35DB85410842F9C85A8C88d97c'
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
  const guardState: PolicyGuardState = { status: 'known', guardAddress: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D }

  const renderEdit = () => {
    const setup = createAllowlistSetupTxs({
      chainId: SEPOLIA,
      safeAddress: SAFE,
      guardAddress: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D,
      guardState,
      configurations: changeSet,
    })
    mockBuild.mockReturnValue({ guardState, ...setup })
    return renderReview({}, editedRecipients, {
      rules: editedRules,
      baseline,
      baselineGuard: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D,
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

    expect(mockBuild).toHaveBeenCalledWith(editedRules, toAllowlistRules(baseline), POLICY_GUARD_DELAY_10MIN_EXPIRY_7D)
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
    renderReview({}, recipients, { rules, baseline: kept, baselineGuard: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D })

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
    renderReview({}, recipients, { rules, baseline, baselineGuard: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D })

    expect(within(tokenItem(ZERO_ADDRESS)).getByText('Added')).toBeInTheDocument()
    expect(within(recipientRow(ZERO_ADDRESS, OTHER)).getByText('Added')).toBeInTheDocument()
  })

  it('should, when editing, give each recipient its own row, so a badge never overlaps another recipient', () => {
    renderEdit()

    const grids = screen.getAllByTestId('allowlist-review-recipients')
    expect(grids).toHaveLength(2)
    grids.forEach((grid) => expect(grid).toHaveClass('grid-cols-1'))
  })

  it('should, when one recipient of a token is removed and two are added, list all of them and count the allowed ones', () => {
    const secondNewbie = checksumAddress(faker.finance.ethereumAddress())
    const rules = [{ tokenAddress: USDC, recipients: [RECIPIENT, NEWBIE, secondNewbie] }]
    mockBuild.mockReturnValue({ guardState, ...setupFor(guardState) })

    renderReview({}, recipients, { rules, baseline, baselineGuard: POLICY_GUARD_DELAY_10MIN_EXPIRY_7D })

    expect(within(recipientRow(USDC, RECIPIENT)).queryByText(/Added|Removed/)).not.toBeInTheDocument()
    expect(within(recipientRow(USDC, NEWBIE)).getByText('Added')).toBeInTheDocument()
    expect(within(recipientRow(USDC, secondNewbie)).getByText('Added')).toBeInTheDocument()
    expect(within(recipientRow(USDC, OTHER)).getByText('Removed')).toBeInTheDocument()
    expect(
      within(screen.getByTestId(`allowlist-review-rule-${USDC}`)).getByText('Allowed recipients (3)'),
    ).toBeInTheDocument()
  })

  it('shows a removed token the Safe no longer holds by its live symbol and logo', () => {
    renderEdit()

    const removed = tokenItem(DAI)
    expect(within(removed).getByText('Removed')).toBeInTheDocument()
    expect(within(removed).getByText('DAI')).toHaveClass('text-muted-foreground', 'opacity-50')
    expect(within(removed).getByTestId('allowlist-review-token-address')).toHaveClass('opacity-50')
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

    expect(mockPolicyGuardDelay).toHaveBeenCalledWith(SEPOLIA, POLICY_GUARD_DELAY_10MIN_EXPIRY_7D)
    const summary = screen.getByRole('status')
    expect(summary).toHaveTextContent(/This starts a 10-minute wait/)
    expect(within(summary).getByTestId('tooltip-content')).toHaveTextContent(
      'Any signer or proposer can start a cancel before the change applies.',
    )
  })

  it('marks the recipients and the token the request removes, and the recipient it adds', () => {
    renderEdit()

    expect(actionLabels()).toEqual(['1SafePolicyGuard: requestConfiguration'])
    fireEvent.click(screen.getAllByTestId('action-item')[0])

    const rows = screen.getAllByTestId('allowlist-rule')
    const [usdc, dai] = rows
    expect(rows).toHaveLength(2)
    expect(within(usdc).getAllByTestId('change-marker-added')).toHaveLength(1)
    expect(within(usdc).getAllByTestId('change-marker-removed')).toHaveLength(1)
    expect(within(dai).getByTestId('allowlist-token')).toContainElement(
      within(dai).getAllByTestId('change-marker-removed')[0],
    )
    expect(within(dai).getAllByTestId('change-marker-removed')).toHaveLength(2)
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
