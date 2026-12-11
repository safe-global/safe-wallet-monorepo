import { useFormContext } from 'react-hook-form'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import { renderWithUserEvent, screen, waitFor, within } from '@/tests/test-utils'
import useSpendingLimitTokenOptions from '@/hooks/useSpendingLimitTokenOptions'
import { tokenOptionBuilder } from '@/utils/tokenOptions.testData'
import { buildSafeAccountId } from '../../../SafeAccountSelector/utils'
import type { SafeAccountOption } from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import {
  INELIGIBILITY_TEXT,
  SAFE_ACCOUNT_SELECTOR_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/constants'
import {
  ADD_SPENDER_LABEL,
  CALLOUT_DISMISS_LABEL,
  CALLOUT_TITLE,
  NEXT_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/constants'
import {
  createDefaultFormValues,
  createEmptySpender,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/types'
import { spendingLimitStateBuilder } from '@/tests/builders/spendingLimits'
import { useExistingSpendingLimits } from '../../ExistingSpendingLimitsProvider'
import { EditModeProvider } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/EditModeContext'
import {
  DISCARD_CHANGES_LABEL,
  REMOVE_SPENDER_LABEL,
} from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/constants'
import SpendingLimitPolicyForm, { type SpendingLimitPolicyFormProps } from '../SpendingLimitPolicyForm'

const SAFE_A = '0xAAAAaaaaAAaaaaAAAaAAaaaAaAaaaaaAAAaaAAaA'
const SPENDER = '0x1234567890123456789012345678901234567890'
const SPENDER_B = '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd'
const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'

const mockTokens = [
  tokenOptionBuilder()
    .with({
      address: ZERO_ADDRESS,
      symbol: 'ETH',
      name: 'Ether',
      group: 'held',
      balance: '1000000000000000000',
      fiatBalance: '2000',
      fiatConversion: '2000',
    })
    .build(),
  tokenOptionBuilder()
    .with({
      address: USDC,
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
      group: 'held',
      balance: '0',
      fiatBalance: '0',
      fiatConversion: '1',
    })
    .build(),
]

jest.mock('@/components/common/ChainIndicator', () => {
  const Mock = ({ chainId }: { chainId: string }) => <img data-testid="chain-logo-img" alt={`chain-${chainId}`} />
  Mock.displayName = 'ChainIndicator'
  return { __esModule: true, default: Mock }
})

jest.mock('@/components/common/AddressBookInput', () => {
  const MockAddressBookInput = ({
    name,
    validate,
    deps,
    'data-testid': testId,
  }: {
    name: string
    validate?: (value: string) => string | undefined
    deps?: string[]
    'data-testid'?: string
  }) => {
    const { register } = useFormContext()
    return <input data-testid={testId} {...register(name, { required: true, validate, deps })} />
  }
  return { __esModule: true, default: MockAddressBookInput }
})

jest.mock('@/components/common/TokenSelector', () => ({
  __esModule: true,
  default: ({
    value,
    onChange,
    excludeAddresses = [],
    helperText,
    'data-testid': testId = 'limit-token-selector',
  }: {
    value?: string
    onChange: (next: string | undefined) => void
    excludeAddresses?: string[]
    helperText?: React.ReactNode
    'data-testid'?: string
  }) => (
    <div>
      <select data-testid={testId} value={value ?? ''} onChange={(event) => onChange(event.target.value || undefined)}>
        <option value="">none</option>
        {mockTokens
          .filter((token) => !excludeAddresses.includes(token.address))
          .map((token) => (
            <option key={token.address} value={token.address}>
              {token.symbol}
            </option>
          ))}
      </select>
      {helperText}
    </div>
  ),
}))

jest.mock('@/hooks/useSpendingLimitTokenOptions', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('@/hooks/useChainId', () => ({ __esModule: true, default: () => '1' }))
jest.mock('../../ExistingSpendingLimitsProvider', () => ({
  useExistingSpendingLimits: jest.fn(() => ({ loading: false })),
}))

const mockUseExisting = useExistingSpendingLimits as jest.MockedFunction<typeof useExistingSpendingLimits>

const mockUseOptions = useSpendingLimitTokenOptions as jest.MockedFunction<typeof useSpendingLimitTokenOptions>

const treasury: SafeAccountOption = {
  id: buildSafeAccountId('1', SAFE_A),
  chainId: '1',
  address: SAFE_A,
  name: 'Treasury',
  threshold: 2,
  owners: 3,
  eligibility: 'signer',
  chain: { chainId: '1', chainName: 'Ethereum', chainLogoUri: null, shortName: 'eth' },
}

const notActivated: SafeAccountOption = {
  ...treasury,
  id: buildSafeAccountId('137', SAFE_A),
  chainId: '137',
  ineligibleReason: 'not-activated',
}

const unsupportedNetwork: SafeAccountOption = {
  ...treasury,
  id: buildSafeAccountId('137', SAFE_A),
  chainId: '137',
  ineligibleReason: 'unsupported-chain',
}

const allowlisted: SafeAccountOption = { ...treasury, ineligibleReason: 'allowlist-active' }

const renderForm = (props: Partial<SpendingLimitPolicyFormProps> = {}) => {
  const onSubmit = jest.fn()
  const onSafeChange = jest.fn()
  const onSpendersChange = jest.fn()
  const buildUi = (override: Partial<SpendingLimitPolicyFormProps> = {}) => (
    <SpendingLimitPolicyForm
      defaultValues={createDefaultFormValues()}
      onSubmit={onSubmit}
      accounts={[treasury]}
      isAccountsLoading={false}
      isAccountsError={false}
      onRetryAccounts={jest.fn()}
      isCalloutDismissed={false}
      onDismissCallout={jest.fn()}
      hasWallet
      onSafeChange={onSafeChange}
      onSpendersChange={onSpendersChange}
      {...props}
      {...override}
    />
  )
  return { ...renderWithUserEvent(buildUi()), buildUi, onSubmit, onSafeChange, onSpendersChange }
}

// The mocked TokenSelector is a <select>, so it also answers to role combobox and role option — hence
// the Safe selector is found by its label and its rows by `safe-account-option` rather than by role.
const pickSafe = async (user: ReturnType<typeof renderForm>['user']) => {
  const trigger = screen.getByLabelText(SAFE_ACCOUNT_SELECTOR_LABEL)
  await user.click(trigger)
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
  await user.click(await screen.findByTestId('safe-account-option'))
}

const fillFirstSpender = async (user: ReturnType<typeof renderForm>['user']) => {
  await user.type(screen.getAllByTestId('spender-address-input')[0], SPENDER)
  await user.selectOptions(screen.getAllByTestId('limit-token-selector')[0], ZERO_ADDRESS)
  await user.type(screen.getAllByTestId('limit-amount-input')[0], '1')
}

describe('SpendingLimitPolicyForm', () => {
  beforeEach(() => {
    mockUseOptions.mockReturnValue({
      options: mockTokens,
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
      isPopularLoading: false,
      isPopularError: false,
      refetchPopular: jest.fn(),
      identityKey: `1:${SAFE_A}`,
    })
  })

  it('renders the callout, the Safe selector, one spender card and a disabled Next', () => {
    renderForm()

    expect(screen.getByText(CALLOUT_TITLE)).toBeInTheDocument()
    expect(screen.getByLabelText(SAFE_ACCOUNT_SELECTOR_LABEL)).toBeInTheDocument()
    expect(screen.getAllByTestId('spender-card')).toHaveLength(1)
    expect(screen.getByRole('button', { name: NEXT_LABEL })).toBeDisabled()
  })

  it('should, when the chosen Safe has an active recipient allowlist, say that it refuses the change and link to the help article', () => {
    renderForm({
      accounts: [allowlisted],
      defaultValues: { ...createDefaultFormValues(), safe: allowlisted.id },
    })

    const notice = screen.getByTestId('spending-limit-allowlist-notice')
    expect(notice).toHaveTextContent('This Safe account has a recipient allowlist')
    expect(notice).toHaveTextContent(
      'While the allowlist is active, it refuses any new or changed spending limit on this Safe account.',
    )
    expect(within(notice).getByRole('link', { name: /Learn more/ })).toHaveAttribute('href', HelpCenterArticle.POLICIES)
  })

  it('should, when the prefilled Safe has an active recipient allowlist, name the reason and keep Next disabled', async () => {
    const { user } = renderForm({
      accounts: [allowlisted],
      defaultValues: { ...createDefaultFormValues(), safe: allowlisted.id },
    })

    await fillFirstSpender(user)

    await waitFor(() => expect(screen.getAllByTestId('limit-amount-input')[0]).toHaveValue('1'))
    expect(screen.getByRole('button', { name: NEXT_LABEL })).toBeDisabled()
    expect(screen.getByText(INELIGIBILITY_TEXT['allowlist-active'])).toBeInTheDocument()
  })

  it('should, when the chosen Safe has no recipient allowlist, show no allowlist notice', async () => {
    const { user } = renderForm()

    await pickSafe(user)

    expect(screen.queryByTestId('spending-limit-allowlist-notice')).not.toBeInTheDocument()
  })

  it('enables Next once a Safe, a spender and one complete limit row are valid, and submits the policy', async () => {
    const { user, onSubmit, onSafeChange } = renderForm()

    await pickSafe(user)
    expect(onSafeChange).toHaveBeenCalledWith('1', SAFE_A)
    await fillFirstSpender(user)

    const next = screen.getByRole('button', { name: NEXT_LABEL })
    await waitFor(() => expect(next).toBeEnabled())
    await user.click(next)

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        {
          safe: `1:${SAFE_A}`,
          spenders: [{ address: SPENDER, limits: [{ tokenAddress: ZERO_ADDRESS, amount: '1', resetTime: '0' }] }],
        },
        expect.anything(),
      ),
    )
  })

  it('keeps Next disabled when the prefilled Safe is not activated', async () => {
    const { user } = renderForm({
      accounts: [treasury, notActivated],
      defaultValues: { ...createDefaultFormValues(), safe: notActivated.id },
    })

    await fillFirstSpender(user)

    await waitFor(() => expect(screen.getAllByTestId('limit-amount-input')[0]).toHaveValue('1'))
    expect(screen.getByRole('button', { name: NEXT_LABEL })).toBeDisabled()
  })

  it('keeps Next disabled and names the network when the prefilled Safe is on an unsupported one', async () => {
    const { user } = renderForm({
      accounts: [treasury, unsupportedNetwork],
      defaultValues: { ...createDefaultFormValues(), safe: unsupportedNetwork.id },
    })

    await fillFirstSpender(user)

    await waitFor(() => expect(screen.getAllByTestId('limit-amount-input')[0]).toHaveValue('1'))
    expect(screen.getByRole('button', { name: NEXT_LABEL })).toBeDisabled()
    expect(screen.getByText(INELIGIBILITY_TEXT['unsupported-chain'])).toBeInTheDocument()
  })

  it('keeps Next disabled when the prefilled Safe is missing from the resolved accounts', async () => {
    const { user } = renderForm({
      accounts: [treasury],
      defaultValues: { ...createDefaultFormValues(), safe: notActivated.id },
    })

    await fillFirstSpender(user)

    await waitFor(() => expect(screen.getAllByTestId('limit-amount-input')[0]).toHaveValue('1'))
    expect(screen.getByRole('button', { name: NEXT_LABEL })).toBeDisabled()
  })

  it('enables Next when the prefilled Safe is activated', async () => {
    const { user } = renderForm({
      accounts: [treasury, notActivated],
      defaultValues: { ...createDefaultFormValues(), safe: treasury.id },
    })

    await fillFirstSpender(user)

    await waitFor(() => expect(screen.getByRole('button', { name: NEXT_LABEL })).toBeEnabled())
  })

  it('keeps Next disabled while a second spender is incomplete', async () => {
    const { user } = renderForm()

    await pickSafe(user)
    await fillFirstSpender(user)
    await user.click(screen.getByRole('button', { name: ADD_SPENDER_LABEL }))

    expect(screen.getAllByTestId('spender-card')).toHaveLength(2)
    await waitFor(() => expect(screen.getByRole('button', { name: NEXT_LABEL })).toBeDisabled())
  })

  it('removes a spender and keeps the remaining one valid, enabling Next', async () => {
    const { user } = renderForm({
      defaultValues: {
        safe: `1:${SAFE_A}`,
        spenders: [
          { address: SPENDER, limits: [{ tokenAddress: ZERO_ADDRESS, amount: '1', resetTime: '0' }] },
          { address: SPENDER_B, limits: [{ tokenAddress: ZERO_ADDRESS, amount: '1', resetTime: '0' }] },
        ],
      },
    })

    await user.click(screen.getAllByTestId('remove-spender-btn')[0])

    expect(screen.getAllByTestId('spender-card')).toHaveLength(1)
    expect(screen.getByTestId('spender-address-input')).toHaveValue(SPENDER_B)
    expect(screen.getByTestId('limit-amount-input')).toHaveValue('1')
    await waitFor(() => expect(screen.getByRole('button', { name: NEXT_LABEL })).toBeEnabled())
  })

  it('reports the spender addresses for the poisoning check', async () => {
    const { user, onSpendersChange } = renderForm()

    await user.type(screen.getAllByTestId('spender-address-input')[0], SPENDER)

    await waitFor(() => expect(onSpendersChange).toHaveBeenLastCalledWith([SPENDER]))
  })

  it('starts the policy over when the scoped Safe changes, keeping only the new Safe', async () => {
    const { rerender, buildUi } = renderForm({
      scopeKey: `1:${SAFE_A}`,
      defaultValues: {
        safe: `1:${SAFE_A}`,
        spenders: [
          { address: SPENDER, limits: [{ tokenAddress: ZERO_ADDRESS, amount: '1', resetTime: '10080' }] },
          { address: SPENDER_B, limits: [{ tokenAddress: USDC, amount: '2', resetTime: '0' }] },
        ],
      },
    })

    rerender(buildUi({ scopeKey: `137:${SAFE_A}` }))

    await waitFor(() => expect(screen.getAllByTestId('spender-card')).toHaveLength(1))
    expect(screen.getByTestId('spender-address-input')).toHaveValue('')
    expect(screen.getByTestId('limit-token-selector')).toHaveValue('')
    expect(screen.getByTestId('limit-amount-input')).toHaveValue('')
    expect(screen.getByTestId('frequency-select')).toHaveTextContent('One time')
    expect(screen.getByLabelText(SAFE_ACCOUNT_SELECTOR_LABEL)).toHaveTextContent('Treasury')
    await waitFor(() => expect(screen.getByRole('button', { name: NEXT_LABEL })).toBeDisabled())
  })

  it('does not clear anything on the first Safe selection', async () => {
    const { user, rerender, buildUi } = renderForm({
      scopeKey: undefined,
      defaultValues: { safe: '', spenders: [createEmptySpender()] },
    })

    await fillFirstSpender(user)
    rerender(buildUi({ scopeKey: `1:${SAFE_A}` }))

    expect(screen.getAllByTestId('limit-token-selector')[0]).toHaveValue(ZERO_ADDRESS)
  })

  // The dismissal is owned above `TxFlow` so it survives a trip to Review and back, which means the
  // form reports the click rather than hiding the callout itself.
  it('hands the callout dismissal to its owner', async () => {
    const onDismissCallout = jest.fn()
    const { user } = renderForm({ onDismissCallout })

    await user.click(screen.getByRole('button', { name: CALLOUT_DISMISS_LABEL }))

    expect(onDismissCallout).toHaveBeenCalled()
  })

  it('hides the callout once its owner says it was dismissed', () => {
    renderForm({ isCalloutDismissed: true })

    expect(screen.queryByText(CALLOUT_TITLE)).not.toBeInTheDocument()
  })

  describe('in edit mode', () => {
    const SAFE_ID = buildSafeAccountId('1', SAFE_A)
    const onChainLimit = spendingLimitStateBuilder()
      .with({
        beneficiary: SPENDER,
        amount: '100000000',
        resetTimeMin: '1440',
        token: { address: USDC, symbol: 'USDC', decimals: 6, logoUri: '' },
      })
      .build()
    const prefilled = {
      safe: SAFE_ID,
      spenders: [{ address: SPENDER, limits: [{ tokenAddress: USDC, amount: '100', resetTime: '1440' }] }],
    }

    const renderEdit = (props: Partial<SpendingLimitPolicyFormProps> = {}) =>
      renderWithUserEvent(
        <EditModeProvider>
          <SpendingLimitPolicyForm
            defaultValues={prefilled}
            onSubmit={jest.fn()}
            accounts={[treasury]}
            isAccountsLoading={false}
            isAccountsError={false}
            onRetryAccounts={jest.fn()}
            isCalloutDismissed
            onDismissCallout={jest.fn()}
            hasWallet
            onSafeChange={jest.fn()}
            onSpendersChange={jest.fn()}
            {...props}
          />
        </EditModeProvider>,
      )

    beforeEach(() => mockUseExisting.mockReturnValue({ limits: [onChainLimit], loading: false }))

    it('shows the Safe account in full, without offering the others', () => {
      renderEdit()

      expect(screen.getByTestId('safe-account-readonly')).toHaveTextContent('Treasury')
      expect(screen.queryByTestId('safe-account-selector')).not.toBeInTheDocument()
    })

    it('neither flags the Safe nor blocks the edit when its network is no longer supported', async () => {
      const { user } = renderEdit({ accounts: [{ ...treasury, ineligibleReason: 'unsupported-chain' }] })

      expect(screen.getByTestId('safe-account-readonly')).toHaveTextContent('Treasury')
      expect(screen.queryByText(INELIGIBILITY_TEXT['unsupported-chain'])).not.toBeInTheDocument()

      const amount = screen.getByTestId('limit-amount-input')
      await user.clear(amount)
      await user.type(amount, '80')

      await waitFor(() => expect(screen.getByTestId('next-btn')).toBeEnabled())
    })

    it('should, when the Safe of the edit has an active recipient allowlist, warn that it refuses the change', () => {
      renderEdit({ accounts: [allowlisted] })

      expect(screen.getByTestId('spending-limit-allowlist-notice')).toHaveTextContent(
        'This Safe account has a recipient allowlist',
      )
    })

    it('lets the last spender be removed, which the create flow forbids', () => {
      renderEdit()

      expect(screen.getByRole('button', { name: REMOVE_SPENDER_LABEL })).toBeInTheDocument()
    })

    it('withdraws the offer to move on once the change is undone', async () => {
      const { user } = renderEdit()
      const amount = screen.getByTestId('limit-amount-input')

      await user.clear(amount)
      await user.type(amount, '80')
      // The form is valid by now, so only the edit being empty can take `Next` away again.
      await waitFor(() => expect(screen.getByTestId('next-btn')).toBeEnabled())

      await user.clear(amount)
      await user.type(amount, '100')

      await waitFor(() => expect(screen.getByTestId('next-btn')).toBeDisabled())
    })

    it('says nothing about removals while the form still carries every limit', () => {
      renderEdit()

      expect(screen.queryByTestId('pending-removals')).not.toBeInTheDocument()
    })

    it('reports what will be removed once a spender is dropped', async () => {
      const { user } = renderEdit()

      await user.click(screen.getByRole('button', { name: REMOVE_SPENDER_LABEL }))

      await waitFor(() =>
        expect(screen.getByTestId('pending-removals')).toHaveTextContent('1 spender and 1 limit will be removed'),
      )
    })

    it('still restores the chain state after a trip to the review step', async () => {
      // Coming back re-seeds the form with what was submitted, so `defaultValues` no longer holds the policy.
      const { user } = renderEdit({ defaultValues: { safe: SAFE_ID, spenders: [] } })
      expect(screen.getByTestId('pending-removals')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: DISCARD_CHANGES_LABEL }))

      await waitFor(() => expect(screen.queryByTestId('pending-removals')).not.toBeInTheDocument())
      expect(screen.getByTestId('spender-card')).toBeInTheDocument()
    })

    it('puts the dropped spender back when the changes are discarded', async () => {
      const { user } = renderEdit()
      await user.click(screen.getByRole('button', { name: REMOVE_SPENDER_LABEL }))
      await waitFor(() => expect(screen.getByTestId('pending-removals')).toBeInTheDocument())

      await user.click(screen.getByRole('button', { name: DISCARD_CHANGES_LABEL }))

      await waitFor(() => expect(screen.queryByTestId('pending-removals')).not.toBeInTheDocument())
      expect(screen.getByTestId('spender-card')).toBeInTheDocument()
    })
  })
})
