import type { ReactNode } from 'react'
import { faker } from '@faker-js/faker'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import { fakerChecksummedAddress, render, screen, fireEvent, within } from '@/tests/test-utils'
import userEvent from '@testing-library/user-event'
import { TxModalContext } from '@/components/tx-flow'
import { TxFlowContext, initialContext } from '@/components/tx-flow/TxFlowProvider'
import { useSafeShieldForAddressPoisoning } from '@/features/safe-shield/public/hooks/useSafeShield'
import { trackEvent } from '@/services/analytics'
import { POLICY_EVENTS } from '@/services/analytics/events/policies'
import { MixpanelEventParams } from '@/services/analytics/mixpanel-events'
import { createAllowlistEntry, type RecipientAllowlistFormValues } from '../../types'
import { SafeScopeContext } from '@safe-global/views/components/tx-flow/safe-scope/context'
import type {
  SafeAccountEntry,
  SafeAccountOption,
} from '@safe-global/views/features/spaces/components/Policies/SafeAccountSelector/types'
import { EditModeProvider } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/EditFlow/EditModeContext'
import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import {
  NESTED_SAFES_LINK_TEXT,
  NESTED_SAFES_NOT_SUPPORTED_TEXT,
  OPEN_APPROVALS_TITLE,
  RECIPIENTS_SEARCH_PLACEHOLDER,
  REMOVE_ALLOWLIST_LABEL,
  REVOKE_APPROVALS_LABEL,
  TOKENS_SEARCH_PLACEHOLDER,
} from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants'
import {
  mockActiveAllowlist,
  mockPartlyEnabledAllowlist,
  mockPendingAllowlist,
} from '../../../../../public/utils/allowlistPolicies'
import RemoveAllowlistFlow from '../../../RemoveAllowlistFlow'
import RemoveGuardFlow from '../../../RemoveGuardFlow'
import { REMOVE_GUARD_LABEL } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { toAllowlistRules } from '../../utils/allowlistEdit'
import { useQueuedGuardTransactions, type QueuedGuardTransactions } from '../../../hooks/useQueuedGuardTransactions'
import { useSpacePolicies } from '../../../hooks/useSpacePolicies'
import type { GuardStatus } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/GuardStatusBanner'
import { buildSafeAccountId, flattenSafeAccounts, groupSafeAccounts } from '../../../SafeAccountSelector/utils'
import { useRecipientAllowlistSafeAccounts } from '../../hooks/useRecipientAllowlistSafeAccounts'
import { useGuardStatus } from '../../hooks/useGuardStatus'
import useHeldTokenAddresses from '../../hooks/useHeldTokenAddresses'
import { tokenOptionsResult } from '@/hooks/useSpendingLimitTokenOptions.testData'
import { useSpendingLimitTokens } from '../../hooks/useSpendingLimitTokens'
import { spendingLimitTokensResult } from '../../hooks/useSpendingLimitTokens.testData'
import { pasteRecipient, pickToken } from '../allowlistForm.testData'
import CreateRecipientAllowlistPolicy from '..'

const SEPOLIA = '11155111'
const SAFE_A = fakerChecksummedAddress()
const SAFE_B = fakerChecksummedAddress()
const RECIPIENT = fakerChecksummedAddress()

const mockSetTxFlow = jest.fn()
const mockPush = jest.fn()

jest.mock('../../hooks/useRecipientAllowlistSafeAccounts', () => ({ useRecipientAllowlistSafeAccounts: jest.fn() }))
jest.mock('../../hooks/useGuardStatus', () => ({ useGuardStatus: jest.fn() }))
jest.mock('@/services/analytics', () => ({
  ...jest.requireActual('@/services/analytics'),
  trackEvent: jest.fn(),
}))
jest.mock('@/features/safe-shield/public/hooks/useSafeShield', () => ({
  ...jest.requireActual('@/features/safe-shield/public/hooks/useSafeShield'),
  useSafeShieldForAddressPoisoning: jest.fn(),
}))

jest.mock('../../hooks/useHeldTokenAddresses')
jest.mock('../../hooks/useSpendingLimitTokens', () => ({ useSpendingLimitTokens: jest.fn() }))
jest.mock('../../../hooks/useSpacePolicies', () => ({ useSpacePolicies: jest.fn() }))
jest.mock('../../../hooks/useQueuedGuardTransactions', () => ({ useQueuedGuardTransactions: jest.fn() }))
jest.mock('@/hooks/useAllAddressBooks', () => ({
  ContactSource: { space: 'space', local: 'local' },
  useMergedAddressBooks: () => ({ list: [], has: () => false, get: () => undefined }),
  useSafeNameResolver: () => () => '',
}))

jest.mock('../../../SafeAccountSelector', () => ({
  __esModule: true,
  default: ({
    accounts,
    value,
    onChange,
    autoFocus,
    isLoading,
    notice,
  }: {
    accounts: SafeAccountEntry[]
    value?: string
    onChange: (id: string) => void
    autoFocus?: boolean
    isLoading?: boolean
    notice?: { title: ReactNode; description: ReactNode }
  }) => (
    <div
      data-testid="selector"
      data-value={value ?? ''}
      data-autofocus={autoFocus || undefined}
      data-loading={isLoading || undefined}
    >
      {notice && <div data-testid="selector-notice">{notice.description}</div>}
      {flattenSafeAccounts(accounts).map(({ id, ineligibleReason }) => (
        <span key={id} data-testid="selector-account" data-id={id} data-reason={ineligibleReason ?? ''} />
      ))}
      <button type="button" onClick={() => onChange(buildSafeAccountId(SEPOLIA, SAFE_B))}>
        pick safe
      </button>
    </div>
  ),
}))

const mockUseAccounts = useRecipientAllowlistSafeAccounts as jest.MockedFunction<
  typeof useRecipientAllowlistSafeAccounts
>
const mockUseGuardStatus = useGuardStatus as jest.MockedFunction<typeof useGuardStatus>
const mockHeld = useHeldTokenAddresses as jest.MockedFunction<typeof useHeldTokenAddresses>
const mockPoisoning = useSafeShieldForAddressPoisoning as jest.MockedFunction<typeof useSafeShieldForAddressPoisoning>
const mockSpendingLimits = useSpendingLimitTokens as jest.MockedFunction<typeof useSpendingLimitTokens>

const spendingLimits = (...args: Parameters<typeof spendingLimitTokensResult>) =>
  mockSpendingLimits.mockReturnValue(spendingLimitTokensResult(...args))

const holdNative = (overrides: Partial<ReturnType<typeof useHeldTokenAddresses>> = {}) =>
  mockHeld.mockReturnValue({
    ...tokenOptionsResult([{ address: ZERO_ADDRESS, symbol: 'ETH', name: 'Ether', decimals: 18, group: 'held' }]),
    addresses: [ZERO_ADDRESS],
    ...overrides,
  })

const completeValues = (): RecipientAllowlistFormValues => ({
  entries: [createAllowlistEntry({ address: ZERO_ADDRESS, symbol: 'ETH' }, [{ address: RECIPIENT, name: 'Dave' }])],
})

const option = (address: string, extra: Partial<SafeAccountOption> = {}): SafeAccountOption => ({
  id: buildSafeAccountId(SEPOLIA, address),
  chainId: SEPOLIA,
  address,
  name: 'Treasury',
  eligibility: 'signer',
  chain: { chainId: SEPOLIA, chainName: 'Sepolia', chainLogoUri: null, shortName: 'sep' },
  ...extra,
})

const accounts = (
  options: SafeAccountOption[],
  extra: Partial<ReturnType<typeof useRecipientAllowlistSafeAccounts>> = {},
) =>
  mockUseAccounts.mockReturnValue({
    accounts: groupSafeAccounts(options),
    isLoading: false,
    isError: false,
    hasWallet: true,
    signersOnly: false,
    refetch: jest.fn(),
    hasSelectableAccount: options.some((entry) => !entry.ineligibleReason),
    ...extra,
  })

const guard = (status?: GuardStatus, retry = jest.fn()) => mockUseGuardStatus.mockReturnValue({ guard: status, retry })

const spacePolicies = (policies: Policy[] = [], isLoading = false, refetch = jest.fn()) =>
  jest.mocked(useSpacePolicies).mockReturnValue({
    policies,
    allowlistApplyRequests: new Map(),
    isLoading,
    isError: false,
    refetch,
  })

const onSafe = <T extends Policy>(policy: T, address: string): T => ({ ...policy, safe: { chainId: SEPOLIA, address } })

const renderStep = (
  scopeKey?: string,
  data?: RecipientAllowlistFormValues,
  { isEditMode = false }: { isEditMode?: boolean } = {},
) => {
  const setScope = jest.fn()
  const onNext = jest.fn()
  const onEditAllowlist = jest.fn()
  const step = <CreateRecipientAllowlistPolicy onEditAllowlist={onEditAllowlist} />
  const tree = (key?: string) => (
    <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow: mockSetTxFlow, setFullWidth: jest.fn() }}>
      <TxFlowContext.Provider value={{ ...initialContext, data: data && { ...data, rules: [] }, onNext }}>
        <SafeScopeContext.Provider
          value={{
            scope: key
              ? {
                  chainId: SEPOLIA,
                  safeAddress: key.split(':')[1],
                  scopeKey: key as `${string}:${string}`,
                  safeLoaded: true,
                  safeLoading: false,
                }
              : undefined,
            setScope,
            clearScope: jest.fn(),
          }}
        >
          {isEditMode ? <EditModeProvider>{step}</EditModeProvider> : step}
        </SafeScopeContext.Provider>
      </TxFlowContext.Provider>
    </TxModalContext.Provider>
  )
  const { rerender } = render(tree(scopeKey), { routerProps: { push: mockPush } })
  return {
    setScope,
    onNext,
    onEditAllowlist,
    switchTo: (key?: string) => rerender(tree(key)),
    rerender: () => rerender(tree(scopeKey)),
  }
}

describe('CreateRecipientAllowlistPolicy', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    guard(undefined)
    holdNative()
    spendingLimits()
    spacePolicies()
    jest.mocked(useQueuedGuardTransactions).mockReturnValue({ transactions: [] })
  })

  it('should, when the Safe picked in a setup has a live allowlist, hand that allowlist over to be edited', () => {
    const live = onSafe(mockActiveAllowlist(), SAFE_A)
    accounts([option(SAFE_A)])
    guard({ status: 'known' })
    spacePolicies([live])

    const { onEditAllowlist } = renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(onEditAllowlist).toHaveBeenCalledWith(live)
  })

  it.each([
    [
      'a change of its live allowlist',
      false,
      'Execute, reject or delete the queued transaction of this allowlist first.',
    ],
    ['a change of its guard', true, "A queued transaction changes this Safe's guard. Reject or delete it first."],
  ])('should, when the queue of the Safe picked holds %s, say so instead of opening the edit', (_, setsGuard, text) => {
    accounts([option(SAFE_A)])
    guard({ status: 'known' })
    spacePolicies([onSafe(mockActiveAllowlist(), SAFE_A)])
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    jest.mocked(useQueuedGuardTransactions).mockReturnValue({
      transactions: [{ safeTxHash, nonce: faker.number.int({ max: 500 }), appliedRoots: [], setsGuard }],
    })

    const { onEditAllowlist } = renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())

    expect(onEditAllowlist).not.toHaveBeenCalled()
    expect(screen.getByTestId('change-block-note')).toHaveTextContent(text)
    expect(mockUseGuardStatus).toHaveBeenLastCalledWith(undefined)
  })

  it('should, when a queued transaction sets a guard of a Safe without an allowlist, disable Next and say why', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    jest.mocked(useQueuedGuardTransactions).mockReturnValue({
      transactions: [{ safeTxHash, nonce: faker.number.int({ max: 500 }), appliedRoots: [], setsGuard: true }],
    })

    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())

    expect(screen.getByTestId('next-btn')).toBeDisabled()
    expect(screen.getByTestId('change-block-note')).toHaveTextContent(
      "A queued transaction changes this Safe's guard. Reject or delete it first.",
    )
  })

  it.each([
    ['is read again', { transactions: [], unknown: 'loading' }, "Checking the Safe's queue…"],
    ['could not be read', { transactions: [], unknown: 'failed' }, "Couldn't check the Safe's queue."],
    [
      'holds a new guard setter',
      { transactions: [{ safeTxHash: '', nonce: 1, appliedRoots: [], setsGuard: true }] },
      "A queued transaction changes this Safe's guard. Reject or delete it first.",
    ],
  ] satisfies [string, QueuedGuardTransactions, string][])(
    'should, when the queue of the Safe %s while the form is filled in, disable Next with the reason and keep the form',
    (_, queue, reason) => {
      accounts([option(SAFE_A)])
      guard({ status: 'none' })
      const { rerender } = renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())
      const card = screen.getByTestId('allowlist-token-card')
      expect(screen.getByTestId('next-btn')).toBeEnabled()

      jest.mocked(useQueuedGuardTransactions).mockReturnValue(queue)
      rerender()

      expect(screen.getByTestId('next-btn')).toBeDisabled()
      expect(screen.getByTestId('change-block-note')).toHaveTextContent(reason)
      expect(screen.getByTestId('allowlist-token-card')).toBe(card)

      jest.mocked(useQueuedGuardTransactions).mockReturnValue({ transactions: [] })
      rerender()

      expect(screen.getByTestId('next-btn')).toBeEnabled()
      expect(screen.getByTestId('allowlist-token-card')).toBe(card)
    },
  )

  it('should, while the queue of the Safe picked is read, wait before opening the edit', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'known' })
    spacePolicies([onSafe(mockActiveAllowlist(), SAFE_A)])
    jest.mocked(useQueuedGuardTransactions).mockReturnValue({ transactions: [], unknown: 'loading' })

    const { onEditAllowlist } = renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(onEditAllowlist).not.toHaveBeenCalled()
    expect(screen.getByTestId('change-block-note')).toHaveTextContent("Checking the Safe's queue…")
  })

  it('should, when another Safe has a live allowlist, keep the setup', () => {
    accounts([option(SAFE_A), option(SAFE_B)])
    guard({ status: 'none' })
    spacePolicies([onSafe(mockActiveAllowlist(), SAFE_B)])

    const { onEditAllowlist } = renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(onEditAllowlist).not.toHaveBeenCalled()
    screen.getAllByTestId('selector-account').forEach((safe) => expect(safe).toHaveAttribute('data-reason', ''))
  })

  it('should, when editing, not hand the allowlist over again', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'known' })
    spacePolicies([onSafe(mockActiveAllowlist(), SAFE_A)])

    const { onEditAllowlist } = renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues(), { isEditMode: true })

    expect(onEditAllowlist).not.toHaveBeenCalled()
  })

  it('should, when a Safe has an allowlist waiting to be set up, offer it as not selectable', () => {
    accounts([option(SAFE_A), option(SAFE_B)])
    spacePolicies([onSafe(mockPendingAllowlist(), SAFE_B)])

    renderStep()

    const [safeA, safeB] = screen.getAllByTestId('selector-account')
    expect(safeA).toHaveAttribute('data-reason', '')
    expect(safeB).toHaveAttribute('data-reason', 'allowlist-setup-pending')
  })

  it("should, while the Space's policies load, show the Safe selector loading", () => {
    accounts([option(SAFE_A)])
    spacePolicies([], true)

    renderStep()

    expect(screen.getByTestId('selector')).toHaveAttribute('data-loading', 'true')
  })

  it('scopes the flow to the picked Safe', () => {
    accounts([option(SAFE_A), option(SAFE_B)])
    const { setScope } = renderStep()

    fireEvent.click(screen.getByRole('button', { name: 'pick safe' }))

    expect(setScope).toHaveBeenCalledWith(SEPOLIA, SAFE_B)
  })

  it('should, when a Safe is picked, show it in the Safe selector', () => {
    accounts([option(SAFE_A)])
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.getByTestId('selector')).toHaveAttribute('data-value', buildSafeAccountId(SEPOLIA, SAFE_A))
  })

  it('should, when a Safe is picked, check its guards', () => {
    accounts([option(SAFE_A)])
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(mockUseGuardStatus).toHaveBeenLastCalledWith({ chainId: SEPOLIA, safeAddress: SAFE_A })
  })

  it('does not check the guards before a Safe is picked', () => {
    accounts([option(SAFE_A)])
    renderStep()

    expect(mockUseGuardStatus).toHaveBeenLastCalledWith(undefined)
    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it.each<GuardStatus>([
    { status: 'loading' },
    { status: 'error' },
    { status: 'unknown', foreignGuards: [{ slot: 'transaction', address: SAFE_B }] },
    { status: 'unsupported' },
    { status: 'not-activated' },
    { status: 'partial', missingSlot: 'module' },
    { status: 'partial', missingSlot: 'transaction' },
  ])('keeps Next disabled and hides the form, with guard state %o', (status) => {
    accounts([option(SAFE_A)])
    guard(status)
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())

    expect(screen.getByTestId('next-btn')).toBeDisabled()
    expect(screen.queryByTestId('allowlist-token-card')).not.toBeInTheDocument()
  })

  it.each<GuardStatus>([{ status: 'none' }, { status: 'known' }])(
    'enables Next once a token and a recipient are selected, with guard state %o',
    (status) => {
      accounts([option(SAFE_A)])
      guard(status)
      const { onNext } = renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

      expect(screen.getByTestId('allowlist-token-card')).toBeInTheDocument()
      expect(screen.getByTestId('next-btn')).toBeDisabled()

      pickToken('ETH')
      expect(screen.getByTestId('next-btn')).toBeDisabled()

      pasteRecipient(RECIPIENT)
      expect(screen.getByTestId('next-btn')).toBeEnabled()

      fireEvent.click(screen.getByTestId('next-btn'))
      expect(onNext).toHaveBeenCalledWith({
        entries: [
          {
            id: expect.any(String),
            token: { address: ZERO_ADDRESS, symbol: 'ETH' },
            recipients: [{ address: RECIPIENT }],
          },
        ],
        rules: [{ tokenAddress: ZERO_ADDRESS, recipients: [RECIPIENT] }],
      })
    },
  )

  it("should, when two tokens get different recipients, send each token's own recipients to the review", () => {
    const usdc = fakerChecksummedAddress()
    const other = fakerChecksummedAddress()
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    holdNative({
      addresses: [ZERO_ADDRESS, usdc],
      options: [
        { address: ZERO_ADDRESS, symbol: 'ETH', name: 'Ether', decimals: 18, group: 'held' },
        { address: usdc, symbol: 'USDC', name: 'USD Coin', decimals: 6, group: 'held' },
      ],
    })
    const { onNext } = renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    pickToken('ETH')
    pasteRecipient(RECIPIENT)
    fireEvent.click(screen.getByRole('button', { name: 'Add token' }))
    const second = within(screen.getAllByTestId('allowlist-token-card')[1])
    pickToken('USDC', second)
    pasteRecipient(other, second)
    fireEvent.click(screen.getByTestId('next-btn'))

    expect(onNext).toHaveBeenCalledWith(
      expect.objectContaining({
        rules: [
          { tokenAddress: ZERO_ADDRESS, recipients: [RECIPIENT] },
          { tokenAddress: usdc, recipients: [other] },
        ],
      }),
    )
  })

  it('should, when the setup goes on to the review, track the allowlist set with its chain, token count and recipient count', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), {
      entries: [
        createAllowlistEntry({ address: ZERO_ADDRESS, symbol: 'ETH' }, [
          { address: RECIPIENT },
          { address: fakerChecksummedAddress() },
        ]),
      ],
    })

    fireEvent.click(screen.getByTestId('next-btn'))

    expect(trackEvent).toHaveBeenCalledTimes(1)
    expect(trackEvent).toHaveBeenCalledWith(POLICY_EVENTS.RECIPIENT_ALLOWLIST_SET, {
      [MixpanelEventParams.CHAIN_ID]: SEPOLIA,
      [MixpanelEventParams.TOKEN_COUNT]: 1,
      [MixpanelEventParams.RECIPIENT_COUNT]: 2,
    })
  })

  it('should, when a second card has no token yet, keep Next disabled', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())

    fireEvent.click(screen.getByRole('button', { name: 'Add token' }))

    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it("should, when the Safe has a spending limit on a token left out, go on to the review with only the picked token's rules", () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    spendingLimits([{ address: fakerChecksummedAddress(), symbol: 'DAI', decimals: 18, logoUri: null }])
    const { onNext } = renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())

    fireEvent.click(screen.getByTestId('next-btn'))

    expect(onNext).toHaveBeenCalledWith(
      expect.objectContaining({ rules: [{ tokenAddress: ZERO_ADDRESS, recipients: [RECIPIENT] }] }),
    )
  })

  it('should, when the spending limits failed to load, keep Next disabled and offer to load them again', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    const refetch = jest.fn()
    spendingLimits([], { isError: true, refetch })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(screen.getByTestId('next-btn')).toBeDisabled()
    expect(refetch).toHaveBeenCalled()
  })

  it('should, when the spending limits are still loading, keep Next disabled', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    spendingLimits([], { isLoading: true })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())

    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it('runs the address-poisoning check on every recipient', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(mockPoisoning).toHaveBeenLastCalledWith([])

    pickToken('ETH')
    pasteRecipient(RECIPIENT)

    expect(mockPoisoning).toHaveBeenLastCalledWith([RECIPIENT])
  })

  it('keeps Next disabled while the held tokens load', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    holdNative({ isLoading: true })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())

    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it('keeps Next disabled when the held tokens fail to load', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    holdNative({ isError: true })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())

    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it('should, when no token is picked, keep Next disabled', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), {
      entries: [createAllowlistEntry(undefined, [{ address: RECIPIENT }])],
    })

    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it("should, when creating, start with none of the Safe's tokens and no recipient picked", () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.queryByRole('button', { name: /^Allow / })).not.toBeInTheDocument()
    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it('disables Next again when the guard state turns unknown', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    const { rerender } = renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())
    expect(screen.getByTestId('next-btn')).toBeEnabled()

    guard({ status: 'unknown', foreignGuards: [{ slot: 'transaction', address: SAFE_B }] })
    rerender()

    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it('restores the selections from the flow data when coming back', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())

    expect(screen.getByRole('button', { name: 'Allow ETH' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Allow Dave' })).toBeInTheDocument()
    expect(screen.getByTestId('next-btn')).toBeEnabled()
  })

  it('should, when the Safe changes, drop the picked tokens and recipients', () => {
    accounts([option(SAFE_A), option(SAFE_B)])
    guard({ status: 'none' })
    const { switchTo } = renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    pickToken('ETH')
    pasteRecipient(RECIPIENT)
    expect(screen.getAllByRole('button', { name: /^Allow / })).toHaveLength(2)

    switchTo(buildSafeAccountId(SEPOLIA, SAFE_B))

    expect(screen.queryByRole('button', { name: /^Allow / })).not.toBeInTheDocument()
    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it('should, when the Safe changes, clear the text typed in the recipient search', () => {
    accounts([option(SAFE_A), option(SAFE_B)])
    guard({ status: 'none' })
    const { switchTo } = renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))
    pickToken('ETH')
    fireEvent.change(screen.getByRole('combobox', { name: RECIPIENTS_SEARCH_PLACEHOLDER }), {
      target: { value: RECIPIENT },
    })

    switchTo(buildSafeAccountId(SEPOLIA, SAFE_B))

    expect(screen.getByRole('combobox', { name: RECIPIENTS_SEARCH_PLACEHOLDER })).toHaveValue('')
  })

  it('should, when a token and a recipient are selected, show the card and no status but the open approvals warning', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())

    expect(screen.getByTestId('allowlist-token-card')).toBeInTheDocument()
    expect(screen.getAllByRole('status')).toEqual([screen.getByTestId('open-approvals-warning')])
  })

  it.each<GuardStatus>([{ status: 'none' }, { status: 'known' }])(
    'shows no guard banner when an allowlist can be set up, with guard state %o',
    (status) => {
      accounts([option(SAFE_A)])
      guard(status)
      renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

      expect(screen.queryByTestId(/^guard-status-/)).not.toBeInTheDocument()
    },
  )

  it('should, when only the transaction guard slot is empty, show the partial guard banner in red and not warn about open approvals', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'partial', missingSlot: 'transaction' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.getByTestId('guard-status-destructive')).toHaveTextContent(
      'The Safe policy guard is only partly enabled',
    )
    expect(screen.queryByTestId('open-approvals-warning')).not.toBeInTheDocument()
  })

  it('should, when the guard lacks the transaction slot and the Safe has no allowlist, close the setup and then start the removal of the guard from the banner', async () => {
    accounts([option(SAFE_A)])
    spacePolicies([])
    guard({ status: 'partial', missingSlot: 'transaction' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    await userEvent.click(screen.getByRole('button', { name: REMOVE_GUARD_LABEL }))

    expect(mockSetTxFlow).toHaveBeenNthCalledWith(1, undefined)
    expect(mockSetTxFlow).toHaveBeenNthCalledWith(2, <RemoveGuardFlow chainId={SEPOLIA} safeAddress={SAFE_A} />)
  })

  it('should, when the guard lacks the module slot, not offer to remove the guard', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'partial', missingSlot: 'module' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.queryByRole('button', { name: REMOVE_GUARD_LABEL })).not.toBeInTheDocument()
  })

  it('should, when only the module guard slot is empty, show the partial guard banner in red and not warn about open approvals', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'partial', missingSlot: 'module' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.getByTestId('guard-status-destructive')).toHaveTextContent(
      'The Safe policy guard is only partly enabled',
    )
    expect(screen.queryByTestId('open-approvals-warning')).not.toBeInTheDocument()
  })

  it('should, when the guard lacks the transaction slot and the policies failed to load, offer a retry and not the removal of the guard', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'partial', missingSlot: 'transaction' })
    jest.mocked(useSpacePolicies).mockReturnValue({
      policies: [],
      allowlistApplyRequests: new Map(),
      isLoading: false,
      isError: true,
      refetch: jest.fn(),
    })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: REMOVE_GUARD_LABEL })).not.toBeInTheDocument()
  })

  it.each(['module', 'transaction'] as const)(
    'should, when the guard lacks the %s slot, close the setup and then start the removal of the Safe allowlist from the banner',
    async (missingSlot) => {
      const partlyEnabled = onSafe(mockPartlyEnabledAllowlist(missingSlot), SAFE_A)
      accounts([option(SAFE_A)])
      guard({ status: 'partial', missingSlot })
      spacePolicies([partlyEnabled])
      renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

      expect(screen.queryByRole('button', { name: REMOVE_GUARD_LABEL })).not.toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: REMOVE_ALLOWLIST_LABEL }))

      expect(mockSetTxFlow).toHaveBeenNthCalledWith(1, undefined)
      expect(mockSetTxFlow).toHaveBeenNthCalledWith(
        2,
        <RemoveAllowlistFlow
          chainId={SEPOLIA}
          safeAddress={SAFE_A}
          guardAddress={partlyEnabled.enforcement.via === 'guard' ? partlyEnabled.enforcement.guardAddress : ''}
          rules={toAllowlistRules(partlyEnabled.data.entries)}
        />,
      )
    },
  )

  it('should, when the guard lacks the module slot and a queued transaction sets a guard, disable the removal and say why', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'partial', missingSlot: 'module' })
    spacePolicies([onSafe(mockPartlyEnabledAllowlist('module'), SAFE_A)])
    const safeTxHash = faker.string.hexadecimal({ length: 64, casing: 'lower' })
    jest.mocked(useQueuedGuardTransactions).mockReturnValue({
      transactions: [{ safeTxHash, nonce: faker.number.int({ max: 500 }), appliedRoots: [], setsGuard: true }],
    })

    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.getByRole('button', { name: REMOVE_ALLOWLIST_LABEL })).toBeDisabled()
    expect(screen.getByTestId('change-block-note')).toHaveTextContent(
      "A queued transaction changes this Safe's guard. Reject or delete it first.",
    )
  })

  it('should, when the guard lacks the module slot and the Safe has no allowlist, say to contact support', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'partial', missingSlot: 'module' })
    spacePolicies([onSafe(mockPartlyEnabledAllowlist('module'), SAFE_B)])
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.getByTestId('guard-status-destructive')).toHaveTextContent(
      "This Safe has no allowlist, so you can't set one up here. Contact support to remove the guard.",
    )
    expect(screen.queryByRole('button', { name: REMOVE_ALLOWLIST_LABEL })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
  })

  it('should, when the guard lacks the module slot and the policies failed to load, read the guards and policies again on retry', () => {
    const retry = jest.fn()
    const refetchPolicies = jest.fn()
    accounts([option(SAFE_A)])
    guard({ status: 'partial', missingSlot: 'module' }, retry)
    jest.mocked(useSpacePolicies).mockReturnValue({
      policies: [],
      allowlistApplyRequests: new Map(),
      isLoading: false,
      isError: true,
      refetch: refetchPolicies,
    })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.queryByRole('button', { name: REMOVE_ALLOWLIST_LABEL })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(retry).toHaveBeenCalledTimes(1)
    expect(refetchPolicies).toHaveBeenCalledTimes(1)
  })

  it('shows the guard banner when the guard blocks an allowlist', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'unsupported' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.getByTestId('guard-status-destructive')).toHaveTextContent('This Safe account needs an update')
  })

  it("should say Nested Safe accounts don't support policies and link to the help article in a new tab", () => {
    accounts([option(SAFE_A)])
    renderStep()

    expect(screen.getByTestId('selector-notice')).toHaveTextContent(NESTED_SAFES_NOT_SUPPORTED_TEXT)
    const link = within(screen.getByTestId('selector-notice')).getByRole('link', { name: NESTED_SAFES_LINK_TEXT })
    expect(link).toHaveAttribute('href', HelpCenterArticle.NESTED_SAFES)
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('should, before a Safe is picked, show the token card', () => {
    accounts([option(SAFE_A)])
    renderStep()

    expect(screen.getByTestId('allowlist-token-card')).toBeInTheDocument()
    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it('should, before a Safe is picked, disable the token and recipient fields', () => {
    accounts([option(SAFE_A)])
    renderStep()

    expect(screen.getByRole('combobox', { name: TOKENS_SEARCH_PLACEHOLDER })).toBeDisabled()
    expect(screen.getByRole('combobox', { name: RECIPIENTS_SEARCH_PLACEHOLDER })).toBeDisabled()
  })

  it('should, before a Safe is picked, mark the Safe selector for focus', () => {
    accounts([option(SAFE_A)])
    renderStep()

    expect(screen.getByTestId('selector')).toHaveAttribute('data-autofocus', 'true')
  })

  it('closes the flow without a discard prompt and opens the Safe settings for an unknown guard', async () => {
    accounts([option(SAFE_A)])
    guard({ status: 'unknown', foreignGuards: [{ slot: 'transaction', address: SAFE_B }] })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues())

    expect(screen.getByTestId('installed-policies')).toHaveTextContent('Unknown policy')
    expect(screen.getByTestId('next-btn')).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: 'Go to Safe settings' }))

    expect(mockSetTxFlow).toHaveBeenCalledWith(undefined)
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining(`/settings/modules?safe=sep:${SAFE_A}`))
  })

  it('should, when a Safe that can take an allowlist is picked, warn that it may have open approvals', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.getByTestId('open-approvals-warning')).toHaveTextContent(OPEN_APPROVALS_TITLE)
  })

  it('should, when Revoke approvals is clicked, close the setup and open the Revoke.cash Safe App in the picked Safe', async () => {
    accounts([option(SAFE_A)])
    guard({ status: 'none' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    await userEvent.click(screen.getByRole('button', { name: REVOKE_APPROVALS_LABEL }))

    expect(mockSetTxFlow).toHaveBeenCalledWith(undefined)
    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining(`/apps/open?safe=sep:${SAFE_A}&appUrl=${encodeURIComponent('https://revoke.cash')}`),
    )
  })

  it('should, when editing, warn that the Safe may have open approvals', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'known' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A), completeValues(), { isEditMode: true })

    expect(screen.getByTestId('open-approvals-warning')).toHaveTextContent(OPEN_APPROVALS_TITLE)
  })

  it('should, when the guard blocks an allowlist, not warn about open approvals', () => {
    accounts([option(SAFE_A)])
    guard({ status: 'unsupported' })
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.queryByTestId('open-approvals-warning')).not.toBeInTheDocument()
  })

  it('retries a failed guard check', () => {
    const retry = jest.fn()
    accounts([option(SAFE_A)])
    guard({ status: 'error' }, retry)
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('does not check the guards of a Safe that cannot take an allowlist', () => {
    accounts([option(SAFE_A, { ineligibleReason: 'unsupported-safe-version' }), option(SAFE_B)])
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(mockUseGuardStatus).toHaveBeenLastCalledWith(undefined)
    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it('hides the form for a selected Safe that cannot take an allowlist', () => {
    accounts([option(SAFE_A, { ineligibleReason: 'unsupported-safe-version' }), option(SAFE_B)])
    renderStep(buildSafeAccountId(SEPOLIA, SAFE_A))

    expect(screen.queryByTestId('allowlist-token-card')).not.toBeInTheDocument()
    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it('says so when no Safe can take an allowlist', () => {
    accounts([option(SAFE_A, { ineligibleReason: 'no-recipient-allowlists' })])
    renderStep()

    expect(screen.getByTestId('no-eligible-safes')).toHaveTextContent('No eligible Safes')
    expect(screen.getByTestId('next-btn')).toBeDisabled()
  })

  it.each([
    ['loading', { isLoading: true }],
    ['failed to load', { isError: true }],
    ['without a wallet', { hasWallet: false }],
  ])('does not claim there are no eligible Safes while %s', (_, extra) => {
    accounts([], extra)
    renderStep()

    expect(screen.queryByTestId('no-eligible-safes')).not.toBeInTheDocument()
  })
})
