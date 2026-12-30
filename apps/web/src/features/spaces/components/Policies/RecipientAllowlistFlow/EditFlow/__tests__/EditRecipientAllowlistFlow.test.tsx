import type { MockedFunction } from 'vitest'
import { faker } from '@faker-js/faker'
import { Children, useState, type ReactNode } from 'react'
import { checksumAddress, sameAddress } from '@safe-global/utils/utils/addresses'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { fakerChecksummedAddress, render, renderWithUserEvent, screen, fireEvent, within } from '@/tests/test-utils'
import { TxFlowContext, initialContext } from '@/components/tx-flow/TxFlowProvider'
import { TxFlowType } from '@/services/analytics/types'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import type { SubmitCallbackWithData } from '@/components/tx-flow/TxFlow'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import { buildSafeScopeKey } from '@safe-global/views/components/tx-flow/safe-scope/utils'
import type { SafeAccountOption } from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import { MOCK_ADDRESSES, MOCK_TOKENS } from '../../../../../public/utils/policies'
import { POLICY_GUARD, mockActiveAllowlist } from '../../../../../public/utils/allowlistPolicies'
import { buildSafeAccountId, groupSafeAccounts } from '../../../SafeAccountSelector/utils'
import { useRecipientAllowlistSafeAccounts } from '../../hooks/useRecipientAllowlistSafeAccounts'
import { useGuardStatus } from '../../hooks/useGuardStatus'
import useHeldTokenAddresses from '../../hooks/useHeldTokenAddresses'
import { tokenOptionsResult } from '@/hooks/useSpendingLimitTokenOptions.testData'
import { useSpendingLimitTokens } from '../../hooks/useSpendingLimitTokens'
import { spendingLimitTokensResult } from '../../hooks/useSpendingLimitTokens.testData'
import { createAllowlistEntry, type RecipientAllowlistFlowData } from '../../types'
import { pasteRecipient, pickToken } from '../../CreateStep/allowlistForm.testData'
import { useSaveAllowlistConfiguration } from '../../../hooks/useSaveAllowlistConfiguration'
import EditRecipientAllowlistFlow from '..'

const DAI = '0x6B175474E89094C44Da98b954EedeAC495271d0F'

const mockScope: { safeLoaded: boolean; safeError?: string } = { safeLoaded: true }
const mockRefetchSafe = vi.fn()
const mockFlowProps = vi.fn()

vi.mock('@/components/tx-flow/safe-scope/SafeScopeProvider', () => ({
  SafeScopeProvider: ({
    initial,
    children,
  }: {
    initial: { chainId: string; safeAddress: string }
    children: ReactNode
  }) => (
    <SafeScopeContext.Provider
      value={{
        scope: {
          ...initial,
          scopeKey: buildSafeScopeKey(initial.chainId, initial.safeAddress),
          safeLoaded: mockScope.safeLoaded,
          safeLoading: !mockScope.safeLoaded,
          safeError: mockScope.safeError,
        },
        setScope: vi.fn(),
        clearScope: vi.fn(),
      }}
    >
      {children}
    </SafeScopeContext.Provider>
  ),
}))

vi.mock('@/components/tx-flow/TxFlow', () => ({
  TxFlow: (props: { initialData: RecipientAllowlistFlowData; children: ReactNode; eventCategory: string }) => {
    mockFlowProps(props)
    const [step, setStep] = useState(0)
    const [data, setData] = useState(props.initialData)
    const [title, setTitle] = useState<ReactNode>()
    const steps = Children.toArray(props.children)
    return (
      <TxFlowContext.Provider
        value={{
          ...initialContext,
          step,
          data,
          onNext: (next?: RecipientAllowlistFlowData) => {
            if (next) {
              setData(next)
            }
            setStep((current) => current + 1)
          },
          updateTxLayoutProps: (layout) => setTitle(layout.title),
        }}
      >
        <div data-testid="modal-title">{title}</div>
        {step < steps.length ? steps[step] : <pre data-testid="review-data">{JSON.stringify(data)}</pre>}
      </TxFlowContext.Provider>
    )
  },
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/safes', async () => ({
  ...(await vi.importActual('@safe-global/store/gateway/AUTO_GENERATED/safes')),
  useSafesGetSafeV1Query: () => ({ refetch: mockRefetchSafe }),
}))
vi.mock('../../hooks/useRecipientAllowlistSafeAccounts', () => ({ useRecipientAllowlistSafeAccounts: vi.fn() }))
vi.mock('../../hooks/useGuardStatus', () => ({ useGuardStatus: vi.fn() }))
vi.mock('../../../hooks/useSaveAllowlistConfiguration', () => ({ useSaveAllowlistConfiguration: vi.fn() }))
vi.mock('../../hooks/useHeldTokenAddresses')
vi.mock('../../hooks/useSpendingLimitTokens', () => ({ useSpendingLimitTokens: vi.fn() }))
vi.mock('@/features/safe-shield/public/hooks/useSafeShield', () => ({
  useSafeShield: vi.fn(),
  useSafeShieldForAddressPoisoning: vi.fn(),
}))
vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))
vi.mock('@/hooks/useAllAddressBooks', () => ({
  ContactSource: { space: 'space', local: 'local' },
  useAddressBookItem: () => undefined,
  useMergedAddressBooks: () => ({ has: () => false, get: () => undefined, list: [] }),
  useSafeNameResolver: () => () => '',
}))

const mockHeld = useHeldTokenAddresses as MockedFunction<typeof useHeldTokenAddresses>
const mockSpendingLimits = useSpendingLimitTokens as MockedFunction<typeof useSpendingLimitTokens>

const policy = mockActiveAllowlist()
const { chainId, address: safeAddress } = policy.safe

const holdTokens = (overrides: Partial<ReturnType<typeof useHeldTokenAddresses>> = {}) =>
  mockHeld.mockReturnValue({
    ...tokenOptionsResult(
      [
        { ...MOCK_TOKENS.usdc, name: 'USD Coin', group: 'held' },
        { address: DAI, symbol: 'DAI', name: 'Dai', decimals: 18, group: 'held' },
        { ...MOCK_TOKENS.usdt, name: 'Tether', group: 'popular' },
      ],
      { chainId, safeAddress },
    ),
    addresses: [MOCK_TOKENS.usdc.address, DAI],
    ...overrides,
  })

const treasury: SafeAccountOption = {
  id: buildSafeAccountId(chainId, safeAddress),
  chainId,
  address: safeAddress,
  name: 'Treasury',
  eligibility: 'signer',
  chain: { chainId, chainName: 'Ethereum', chainLogoUri: null, shortName: 'eth' },
}

const recipientChips = () => screen.getAllByRole('button', { name: /^Allow 0x/ })
const next = () => screen.getByTestId('next-btn')
const reviewData = () => JSON.parse(screen.getByTestId('review-data').textContent ?? '') as RecipientAllowlistFlowData
const card = (index: number) => within(screen.getAllByTestId('allowlist-token-card')[index])
const recipientChip = (index: number, address: string) =>
  card(index).getByRole('button', { name: `Allow ${shortenAddress(checksumAddress(address))}` })

const renderFlow = () => render(<EditRecipientAllowlistFlow policy={policy} />)
const save = vi.fn()

describe('EditRecipientAllowlistFlow', () => {
  beforeEach(() => {
    vi.mocked(useSaveAllowlistConfiguration).mockReturnValue({ save, fail: vi.fn() })
    vi.clearAllMocks()
    mockScope.safeLoaded = true
    mockScope.safeError = undefined
    holdTokens()
    mockSpendingLimits.mockReturnValue(spendingLimitTokensResult())
    vi.mocked(useGuardStatus).mockReturnValue({
      guard: {
        status: 'known',
        guardAddress: POLICY_GUARD,
      },
      retry: vi.fn(),
    } as ReturnType<typeof useGuardStatus>)
    vi.mocked(useRecipientAllowlistSafeAccounts).mockReturnValue({
      accounts: groupSafeAccounts([treasury]),
      isLoading: false,
      isError: false,
      hasWallet: true,
      signersOnly: false,
      refetch: vi.fn(),
      hasSelectableAccount: true,
    })
  })

  it('should, when the Safe or its tokens are still loading, wait before opening the form', () => {
    mockScope.safeLoaded = false
    const { rerender } = renderFlow()

    expect(screen.getByTestId('allowlist-edit-loading')).toBeInTheDocument()
    expect(mockFlowProps).not.toHaveBeenCalled()

    mockScope.safeLoaded = true
    holdTokens({ isLoading: true })
    rerender(<EditRecipientAllowlistFlow policy={policy} />)

    expect(screen.getByTestId('allowlist-edit-loading')).toBeInTheDocument()
    expect(mockFlowProps).not.toHaveBeenCalled()
  })

  it("should, when the Safe's tokens cannot be read, show the tokens load error", () => {
    holdTokens({ isError: true, addresses: [] })
    renderFlow()

    expect(screen.getByText('Could not load the tokens in this account.')).toBeInTheDocument()
    expect(mockFlowProps).not.toHaveBeenCalled()
  })

  it("should, when the Safe's tokens cannot be read, load the tokens again on Retry", () => {
    const refetch = vi.fn()
    holdTokens({ isError: true, addresses: [], refetch })
    renderFlow()

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(refetch).toHaveBeenCalledTimes(1)
    expect(mockRefetchSafe).not.toHaveBeenCalled()
  })

  it('should, when a later token refetch fails, keep the form open', () => {
    const { rerender } = renderFlow()

    holdTokens({ isError: true })
    rerender(<EditRecipientAllowlistFlow policy={policy} />)

    expect(screen.getByTestId('recipient-allowlist-create-step')).toBeInTheDocument()
  })

  it('should, when opened, title the modal Edit policy', () => {
    renderFlow()

    expect(screen.getByTestId('modal-title')).toHaveTextContent('Edit policy')
  })

  it('should, when opened, report its events under the edit category', () => {
    renderFlow()

    expect(mockFlowProps).toHaveBeenCalledWith(
      expect.objectContaining({ eventCategory: TxFlowType.EDIT_SPACE_RECIPIENT_ALLOWLIST }),
    )
  })

  it('should not be batchable, since a batched transaction has no safeTxHash to store its requests against', () => {
    renderFlow()

    expect(mockFlowProps).toHaveBeenCalledWith(expect.objectContaining({ isBatchable: false }))
  })

  it('should, once its transaction is signed, store its configuration request with its safeTxHash', () => {
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    const request = { configurations: [], root: faker.string.hexadecimal({ length: 64, casing: 'lower' }) }
    renderFlow()
    const { onSubmit, initialData } = mockFlowProps.mock.calls[0][0] as {
      onSubmit: SubmitCallbackWithData<RecipientAllowlistFlowData>
      initialData: RecipientAllowlistFlowData
    }

    onSubmit({
      txId: `multisig_${safeAddress}_${safeTxHash}`,
      isExecuted: true,
      data: { ...initialData, configurationRequests: [request] },
    })

    expect(save).toHaveBeenCalledWith(request.configurations, safeTxHash)
  })

  it.each([false, true])(
    'should, once its transaction is signed, track the edit once, with its chain, its token count and its distinct recipient count, executed: %s',
    (isExecuted) => {
      const shared = fakerChecksummedAddress()
      const entries = [
        createAllowlistEntry(undefined, [{ address: shared }, { address: fakerChecksummedAddress() }]),
        createAllowlistEntry(undefined, [{ address: shared }, { address: fakerChecksummedAddress() }]),
      ]
      renderFlow()
      const { onSubmit, initialData } = mockFlowProps.mock.calls[0][0] as {
        onSubmit: SubmitCallbackWithData<RecipientAllowlistFlowData>
        initialData: RecipientAllowlistFlowData
      }

      onSubmit({ txId: 'tx', isExecuted, data: { ...initialData, entries } })

      expect(trackEvent).toHaveBeenCalledTimes(1)
      expect(trackEvent).toHaveBeenCalledWith(POLICY_EVENTS.RECIPIENT_ALLOWLIST_EDIT_SIGNED, {
        [MixpanelEventParams.CHAIN_ID]: chainId,
        [MixpanelEventParams.IS_EXECUTED]: isExecuted,
        [MixpanelEventParams.TOKEN_COUNT]: 2,
        [MixpanelEventParams.RECIPIENT_COUNT]: 3,
      })
    },
  )

  it('should, when the edit goes on to the review, not track it as a new allowlist set', () => {
    renderFlow()

    fireEvent.click(recipientChip(0, MOCK_ADDRESSES.unresolved))
    fireEvent.click(next())

    expect(trackEvent).not.toHaveBeenCalledWith(POLICY_EVENTS.RECIPIENT_ALLOWLIST_SET, expect.anything())
  })

  it('should, once its transaction is signed, tell the caller which transaction was submitted', () => {
    const txId = `multisig_${safeAddress}_${faker.string.hexadecimal({ length: 64, casing: 'lower' })}`
    const onSubmit = vi.fn()
    render(<EditRecipientAllowlistFlow policy={policy} onSubmit={onSubmit} />)
    const { onSubmit: submitFlow, initialData } = mockFlowProps.mock.calls[0][0] as {
      onSubmit: SubmitCallbackWithData<RecipientAllowlistFlowData>
      initialData: RecipientAllowlistFlowData
    }

    submitFlow({ txId, isExecuted: false, data: initialData })

    expect(onSubmit).toHaveBeenCalledWith({ txId, isExecuted: false })
  })

  it('should, when opened, show a card per live token with that token picked', () => {
    renderFlow()

    expect(card(0).getByRole('button', { name: 'Allow USDC' })).toHaveAttribute('aria-pressed', 'true')
    expect(card(1).getByRole('button', { name: 'Allow USDT' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: 'Allow DAI' })).not.toBeInTheDocument()
  })

  it("should, when opened, show each live token's own recipients picked on its card", () => {
    renderFlow()

    expect(card(0).getAllByRole('button', { name: /^Allow 0x/ })).toHaveLength(3)
    expect(card(1).getAllByRole('button', { name: /^Allow 0x/ })).toHaveLength(2)
    recipientChips().forEach((recipient) => expect(recipient).toHaveAttribute('aria-pressed', 'true'))
  })

  it('should, when opened, fix the Safe the policy is on', () => {
    renderFlow()

    expect(screen.getByTestId('safe-account-readonly')).toBeInTheDocument()
    expect(screen.queryByTestId('safe-account-selector')).not.toBeInTheDocument()
  })

  it('should, when the connected wallet no longer lists the Safe, keep the Safe selector disabled', async () => {
    const otherSafe = fakerChecksummedAddress()
    vi.mocked(useRecipientAllowlistSafeAccounts).mockReturnValue({
      accounts: groupSafeAccounts([{ ...treasury, id: buildSafeAccountId(chainId, otherSafe), address: otherSafe }]),
      isLoading: false,
      isError: false,
      hasWallet: true,
      signersOnly: false,
      refetch: vi.fn(),
      hasSelectableAccount: true,
    })
    const { user } = renderWithUserEvent(<EditRecipientAllowlistFlow policy={policy} />)

    await user.click(screen.getByTestId('safe-account-selector'))

    expect(screen.getByTestId('safe-account-selector')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryAllByRole('option')).toHaveLength(0)
  })

  it('should, when opened, show the edit copy in the summary and on each card', () => {
    renderFlow()

    expect(screen.getAllByRole('status')[0]).toHaveTextContent("You're editing the allowlist on Treasury on Ethereum.")
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(
      'Anything you deselect will be blocked once the change applies.',
    )
    expect(screen.getAllByText('Only transfers of this token to these recipients will be allowed.')).toHaveLength(2)
  })

  it('should, when the Safe read fails, say the Safe could not be loaded and retry loading it', () => {
    mockScope.safeLoaded = false
    mockScope.safeError = 'Failed to load safe info'
    renderFlow()

    expect(screen.getByText('Could not load this Safe account.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(mockRefetchSafe).toHaveBeenCalledTimes(1)
    expect(mockFlowProps).not.toHaveBeenCalled()
  })

  it('should, when the allowlist is edited, enable Next only while it differs from the live one', () => {
    renderFlow()
    expect(next()).toBeDisabled()

    fireEvent.click(recipientChip(0, MOCK_ADDRESSES.bob))
    expect(next()).toBeEnabled()

    pasteRecipient(MOCK_ADDRESSES.bob, card(0))
    expect(next()).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Add token' }))
    pickToken('DAI', card(2))
    expect(next()).toBeDisabled()

    pasteRecipient(MOCK_ADDRESSES.bob, card(2))
    expect(next()).toBeEnabled()
  })

  it("should, when a recipient is added to one token, keep the other token's recipients as they are", () => {
    renderFlow()

    pasteRecipient(MOCK_ADDRESSES.unresolved, card(1))
    fireEvent.click(next())

    const { alice, bob, unresolved } = MOCK_ADDRESSES
    expect(reviewData().rules).toEqual([
      {
        tokenAddress: checksumAddress(MOCK_TOKENS.usdc.address),
        recipients: [alice, bob, unresolved].map(checksumAddress),
      },
      {
        tokenAddress: checksumAddress(MOCK_TOKENS.usdt.address),
        recipients: [alice, bob, unresolved].map(checksumAddress),
      },
    ])
  })

  it('should, when every recipient is removed, keep Next disabled', () => {
    renderFlow()

    recipientChips().forEach((recipient) => fireEvent.click(recipient))

    expect(screen.queryByRole('button', { name: /^Allow 0x/ })).not.toBeInTheDocument()
    expect(next()).toBeDisabled()
  })

  it('should, when the edit goes on to the review, carry the live allowlist as its baseline', () => {
    renderFlow()

    fireEvent.click(recipientChip(0, MOCK_ADDRESSES.unresolved))
    fireEvent.click(next())

    expect(reviewData().baseline).toEqual(JSON.parse(JSON.stringify(policy.data.entries)))
  })

  it("should, when the edit goes on to the review, carry the live allowlist's guard as its baseline guard", () => {
    renderFlow()

    fireEvent.click(recipientChip(0, MOCK_ADDRESSES.unresolved))
    fireEvent.click(next())

    expect(reviewData().baselineGuard).toBe(POLICY_GUARD)
  })

  it('should, when a recipient is taken off a token, send the rules without it to the review', () => {
    renderFlow()

    fireEvent.click(recipientChip(0, MOCK_ADDRESSES.unresolved))
    fireEvent.click(next())

    const { rules } = reviewData()
    expect(rules).toHaveLength(2)
    expect(rules.every(({ recipients }) => recipients.length === 2)).toBe(true)
    expect(
      rules.some(({ recipients }) => recipients.some((recipient) => sameAddress(recipient, MOCK_ADDRESSES.unresolved))),
    ).toBe(false)
  })

  it('should, when the Safe has a spending limit on a token left out, go straight to the review', () => {
    mockSpendingLimits.mockReturnValue(
      spendingLimitTokensResult([{ address: DAI, symbol: 'DAI', decimals: 18, logoUri: null }]),
    )
    renderFlow()

    fireEvent.click(recipientChip(0, MOCK_ADDRESSES.unresolved))
    fireEvent.click(next())

    expect(screen.getByTestId('review-data')).toBeInTheDocument()
  })
})
