import { faker } from '@faker-js/faker'
import type { ComponentProps, ReactElement } from 'react'
import { HelpCenterArticle } from '@safe-global/utils/config/constants'
import useLocalStorage from '@/services/local-storage/useLocalStorage'
import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { act, advanceClock, fireEvent, render, renderWithUserEvent, screen, waitFor, within } from '@/tests/test-utils'
import type { SubmitCallback, SubmitCallbackProps } from '@safe-global/views/components/tx-flow/types'
import type { Policy, QueuedAllowlistPolicy } from '@safe-global/views/features/spaces/components/Policies/types'
import {
  REQUEST_POLICY_FORM_HEIGHT,
  REQUEST_POLICY_FORM_URL,
  REQUEST_POLICY_FORM_WIDTH,
} from '@safe-global/views/features/spaces/components/Policies/constants'
import { TxModalContext, type TxModalContextType } from '@/components/tx-flow'
import { PROPOSER_INTRO_SEEN_KEY } from '@safe-global/views/features/spaces/components/Policies/ProposerIntroDialog/constants'
import { SPENDING_LIMIT_INTRO_SEEN_KEY } from '@safe-global/views/features/spaces/components/Policies/SpendingLimitIntroDialog/constants'
import useWallet from '@/hooks/wallets/useWallet'
import { mockStarterPlan } from '../mocks/plan'
import {
  asActivePolicy,
  mockActivatingPolicy,
  mockActiveSpendingLimit,
  mockMultiSpenderPolicy,
  mockPendingPolicy,
  mockPolicies,
  mockProposerPolicy,
  mockUnenforcedPolicy,
} from '../../../public/utils/policies'
import {
  POLICY_GUARD,
  asAllowlistChangeRow,
  mockActiveAllowlist,
  mockAllowlistAwaitingGuardRemoval,
  mockAllowlistRemovalScheduled,
  mockAllowlistCancel,
  mockAllowlistChangePending,
  mockBlockedSpendingLimit,
  mockPendingAllowlist,
  mockPendingAllowlistRemoval,
  mockReadyToApplyAllowlist,
  withChangeRoot,
} from '../../../public/utils/allowlistPolicies'
import { toAllowlistId } from '../utils/mapAllowlists'
import { toQueuedRowKey } from '../hooks/useActivatingPolicies'
import * as allowlistDetailsModule from '../AllowlistDetails'
import ApplyAllowlistFlow, { type ApplyAllowlistFlowData } from '../ApplyAllowlistFlow'
import ConfirmAllowlistFlow, { type ConfirmAllowlistFlowProps } from '../ConfirmAllowlistFlow'
import { erc20TransferConfiguration } from '../mocks/allowlistWorkspace'
import { usePendingPolicyTransaction } from '../SpendingLimitDetails/hooks/usePendingPolicyTransaction'
import ProposerRoleFlow from '../ProposerRoleFlow'
import { mockWallet } from '@/tests/mocks/hooks'
import { useSpaceSafes } from '../../../public/hooks/useSpaceSafes'
import { safeItemBuilder } from '@/tests/builders/safeItem'
import { safeTxSummaryBuilder } from '@/tests/builders/safeTx'
import EditSpendingLimitFlow from '../SpendingLimitFlow/EditFlow'
import Policies from '../index'
import SpendingLimitFlow from '../SpendingLimitFlow'
import RecipientAllowlistFlow from '../RecipientAllowlistFlow'
import { RECIPIENT_ALLOWLIST_INTRO_SEEN_KEY } from '@safe-global/views/features/spaces/components/Policies/RecipientAllowlistIntroDialog/constants'

jest.mock('@/hooks/wallets/useWallet')

jest.mock('../ProposerRoleFlow', () => ({
  __esModule: true,
  default: () => <div data-testid="proposer-role-flow" />,
}))

const mockUseWallet = useWallet as jest.MockedFunction<typeof useWallet>

let mockHasSeenSpendingLimitIntro: boolean | undefined = false
let mockHasSeenProposerIntro: boolean | undefined = false
let mockHasSeenAllowlistIntro: boolean | undefined = false
const mockSetHasSeenSpendingLimitIntro = jest.fn()
const mockSetHasSeenProposerIntro = jest.fn()
const mockSetHasSeenAllowlistIntro = jest.fn()

jest.mock('@/services/local-storage/useLocalStorage', () => ({
  __esModule: true,
  default: jest.fn((key: string) => {
    if (key === 'proposerIntroSeen') {
      return [mockHasSeenProposerIntro, mockSetHasSeenProposerIntro]
    }
    if (key === 'recipientAllowlistIntroSeen') {
      return [mockHasSeenAllowlistIntro, mockSetHasSeenAllowlistIntro]
    }
    return [mockHasSeenSpendingLimitIntro, mockSetHasSeenSpendingLimitIntro]
  }),
}))

let mockIsAllowlistAvailable = false

jest.mock('@/features/policy-guard/public/hooks/useAllowlistAvailability', () => ({
  ...jest.requireActual('@/features/policy-guard/public/hooks/useAllowlistAvailability'),
  useIsAllowlistAvailableInSpace: () => mockIsAllowlistAvailable,
}))

jest.mock('../RecipientAllowlistFlow', () => ({
  __esModule: true,
  default: () => <div data-testid="recipient-allowlist-flow" />,
}))

jest.mock('@/features/policy-guard/public/hooks/usePolicyGuard', () => ({
  usePolicyGuard: () => ({ state: { status: 'none' }, isLoading: false, isRetrying: false, refetch: jest.fn() }),
}))

// The flow pulls in the protocol-kit initialiser; the page test only needs the flow's identity.
jest.mock('../../../hooks/useSpaceSafeOverviews', () => ({
  useSpaceSafeOverviews: () => ({ ownedByChain: {}, isOwnershipResolved: true }),
}))

jest.mock('../SpendingLimitDetails/hooks/usePendingPolicyTransaction')

jest.mock('../SpendingLimitFlow', () => ({
  __esModule: true,
  default: () => <div data-testid="spending-limit-flow" />,
}))

jest.mock('../SpendingLimitFlow/EditFlow', () => ({
  __esModule: true,
  default: () => <div data-testid="edit-spending-limit-flow" />,
}))

jest.mock('../../../public/hooks/useSpaceSafes', () => ({ useSpaceSafes: jest.fn() }))

const mockUseLocalStorage = jest.mocked(useLocalStorage)
const mockUseSpaceSafes = useSpaceSafes as jest.MockedFunction<typeof useSpaceSafes>

const mockSignerOf = ({ safe }: Pick<Policy, 'safe'>) =>
  mockUseSpaceSafes.mockReturnValue({
    allSafes: [safeItemBuilder().with({ chainId: safe.chainId, address: safe.address, isReadOnly: false }).build()],
    isLoading: false,
    isError: false,
    error: undefined,
    refetch: jest.fn(),
    isUninitialized: false,
  })

const mockUsePendingPolicyTransaction = jest.mocked(usePendingPolicyTransaction)

const renderWithTxModal = () => {
  const setTxFlow = jest.fn()
  const utils = renderWithUserEvent(
    <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
      <Policies />
    </TxModalContext.Provider>,
  )
  return { ...utils, setTxFlow }
}

const resetPageMocks = () => {
  mockHasSeenSpendingLimitIntro = false
  mockHasSeenProposerIntro = false
  mockHasSeenAllowlistIntro = false
  mockIsAllowlistAvailable = false
  jest.clearAllMocks()
  mockUseWallet.mockReturnValue(null)
  mockUseSpaceSafes.mockReturnValue({
    allSafes: [],
    isLoading: false,
    isError: false,
    error: undefined,
    refetch: jest.fn(),
    isUninitialized: false,
  })
}

describe('Policies', () => {
  beforeEach(resetPageMocks)

  it('renders the page title', () => {
    render(<Policies />)

    expect(screen.getByRole('heading', { name: 'Policies' })).toBeInTheDocument()
  })

  it('should, under the title, describe policies and link to the help centre', () => {
    render(<Policies />)

    expect(screen.getByText(/Policies are rules that help you/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Learn more' })).toHaveAttribute('href', HelpCenterArticle.POLICIES)
  })

  it('should hide the description while the policies are loading', () => {
    render(<Policies isLoading />)

    expect(screen.queryByText(/Policies are rules that help you/)).not.toBeInTheDocument()
  })

  it('should hide the description when the policies failed to load', () => {
    render(<Policies isError />)

    expect(screen.queryByText(/Policies are rules that help you/)).not.toBeInTheDocument()
  })

  it('renders the policy catalogue', () => {
    render(<Policies />)

    expect(screen.getByText('Spending limit')).toBeInTheDocument()
    expect(screen.getByText('Proposer role')).toBeInTheDocument()
    expect(screen.getByText('Something missing?')).toBeInTheDocument()
  })

  it('renders the catalogue only, with no table, create button or search', () => {
    render(<Policies />)

    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Create policy/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })
  describe('the spending limit intro', () => {
    it('explains a spending limit before the flow starts', async () => {
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(screen.getByRole('button', { name: /Spending limit/ }))

      expect(screen.getByTestId('spending-limit-intro-dialog')).toBeInTheDocument()
    })

    it('returns to the catalogue with nothing started when dismissed', async () => {
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(screen.getByRole('button', { name: /Spending limit/ }))
      await user.click(screen.getByRole('button', { name: 'Close' }))

      await waitFor(() => expect(screen.queryByTestId('spending-limit-intro-dialog')).not.toBeInTheDocument())
      expect(screen.getByTestId('policy-catalogue')).toBeInTheDocument()
    })

    it('records that it has been shown', async () => {
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(screen.getByRole('button', { name: /Spending limit/ }))
      await user.click(screen.getByRole('button', { name: 'Close' }))

      expect(mockSetHasSeenSpendingLimitIntro).toHaveBeenCalledWith(true)
    })

    it('does not explain again once it has been shown', async () => {
      mockHasSeenSpendingLimitIntro = true
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(screen.getByRole('button', { name: /Spending limit/ }))

      expect(screen.queryByTestId('spending-limit-intro-dialog')).not.toBeInTheDocument()
    })

    it('is unaffected by the proposer intro having been seen', async () => {
      mockHasSeenProposerIntro = true
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(screen.getByRole('button', { name: /Spending limit/ }))

      expect(screen.getByTestId('spending-limit-intro-dialog')).toBeInTheDocument()
    })

    it('records only its own key when dismissed', async () => {
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(screen.getByRole('button', { name: /Spending limit/ }))
      await user.click(screen.getByRole('button', { name: 'Close' }))

      expect(mockSetHasSeenSpendingLimitIntro).toHaveBeenCalledWith(true)
      expect(mockSetHasSeenProposerIntro).not.toHaveBeenCalled()
    })
  })

  describe('the proposer intro', () => {
    it('explains the proposer role before the flow starts', async () => {
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(screen.getByRole('button', { name: 'Set policy: Proposer role' }))

      expect(screen.getByTestId('proposer-intro-dialog')).toBeInTheDocument()
    })

    it('returns to the catalogue with nothing started when dismissed', async () => {
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(screen.getByRole('button', { name: 'Set policy: Proposer role' }))
      await user.click(screen.getByRole('button', { name: 'Close' }))

      await waitFor(() => expect(screen.queryByTestId('proposer-intro-dialog')).not.toBeInTheDocument())
      expect(screen.getByTestId('policy-catalogue')).toBeInTheDocument()
    })

    it('records that it has been shown', async () => {
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(screen.getByRole('button', { name: 'Set policy: Proposer role' }))
      await user.click(screen.getByRole('button', { name: 'Close' }))

      expect(mockSetHasSeenProposerIntro).toHaveBeenCalledWith(true)
      expect(mockSetHasSeenSpendingLimitIntro).not.toHaveBeenCalled()
    })

    it('does not explain again once it has been shown', async () => {
      mockHasSeenProposerIntro = true
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(screen.getByRole('button', { name: 'Set policy: Proposer role' }))

      expect(screen.queryByTestId('proposer-intro-dialog')).not.toBeInTheDocument()
    })

    it('is unaffected by the spending limit intro having been seen', async () => {
      mockHasSeenSpendingLimitIntro = true
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(screen.getByRole('button', { name: 'Set policy: Proposer role' }))

      expect(screen.getByTestId('proposer-intro-dialog')).toBeInTheDocument()
    })

    it('opens the proposer intro and no other policy dialog', async () => {
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(screen.getByRole('button', { name: 'Set policy: Proposer role' }))

      expect(screen.getByTestId('proposer-intro-dialog')).toBeInTheDocument()
      expect(screen.getAllByRole('dialog')).toHaveLength(1)
    })

    it('opens the proposer flow from the intro', async () => {
      const { user, setTxFlow } = renderWithTxModal()

      await user.click(screen.getByRole('button', { name: 'Set policy: Proposer role' }))
      await user.click(await screen.findByRole('button', { name: 'Set up proposer' }))

      expect(setTxFlow).toHaveBeenCalledTimes(1)
      expect(setTxFlow.mock.calls[0][0].type).toBe(ProposerRoleFlow)
      await waitFor(() => expect(screen.queryByTestId('proposer-intro-dialog')).not.toBeInTheDocument())
    })

    it('opens the flow directly once the intro has been seen', async () => {
      mockHasSeenProposerIntro = true
      const { user, setTxFlow } = renderWithTxModal()

      await user.click(screen.getByRole('button', { name: 'Set policy: Proposer role' }))

      expect(setTxFlow).toHaveBeenCalledTimes(1)
      expect(setTxFlow.mock.calls[0][0].type).toBe(ProposerRoleFlow)
      expect(screen.queryByTestId('proposer-intro-dialog')).not.toBeInTheDocument()
    })
  })

  describe('the recipient allowlist', () => {
    const openAddPolicyDialog = async () => {
      const setTxFlow = jest.fn()
      const utils = renderWithUserEvent(
        <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
          <Policies policies={mockPolicies()} />
        </TxModalContext.Provider>,
      )
      await utils.user.click(screen.getByTestId('add-policy-button'))
      return { ...utils, setTxFlow }
    }

    it('should, when no chain enables the allowlist, leave it out of the add policy dialog', async () => {
      await openAddPolicyDialog()

      expect(screen.getByTestId('add-policy-dialog')).toBeInTheDocument()
      expect(screen.queryByTestId('add-policy-option-recipient-allowlist')).not.toBeInTheDocument()
    })

    it('should, when the connected wallet has no Safe account that can take an allowlist, not offer it', async () => {
      mockIsAllowlistAvailable = true
      mockWallet()

      await openAddPolicyDialog()

      expect(screen.getByTestId('add-policy-dialog')).toBeInTheDocument()
      expect(screen.queryByTestId('add-policy-option-recipient-allowlist')).not.toBeInTheDocument()
    })

    it('should, when no chain enables the allowlist, leave it out of the catalogue', () => {
      render(<Policies policies={[]} />)

      expect(screen.queryByRole('button', { name: 'Set policy: Recipient allowlist' })).not.toBeInTheDocument()
    })

    it('should, when a chain enables the allowlist, offer it first in one column', async () => {
      mockIsAllowlistAvailable = true

      await openAddPolicyDialog()

      const options = within(screen.getByTestId('add-policy-options')).getAllByRole('button')
      expect(options[0]).toHaveAttribute('data-testid', 'add-policy-option-recipient-allowlist')
      expect(screen.getByTestId('add-policy-options')).not.toHaveClass('sm:grid-cols-2')
    })

    it('explains the allowlist before the flow starts', async () => {
      mockIsAllowlistAvailable = true
      const { user, setTxFlow } = await openAddPolicyDialog()

      await user.click(screen.getByTestId('add-policy-option-recipient-allowlist'))

      expect(await screen.findByTestId('recipient-allowlist-intro-dialog')).toBeInTheDocument()
      expect(setTxFlow).not.toHaveBeenCalled()
    })

    it('starts the flow from the intro and records that the intro was shown', async () => {
      mockIsAllowlistAvailable = true
      const { user, setTxFlow } = await openAddPolicyDialog()

      await user.click(screen.getByTestId('add-policy-option-recipient-allowlist'))
      await user.click(await screen.findByRole('checkbox', { name: /I understand that anything not allowed/ }))
      await user.click(screen.getByRole('button', { name: 'Set up allowlist' }))

      expect(setTxFlow).toHaveBeenCalledTimes(1)
      expect(setTxFlow.mock.calls[0][0]).toMatchObject({ type: RecipientAllowlistFlow })
      expect(mockSetHasSeenAllowlistIntro).toHaveBeenCalledWith(true)
      expect(mockSetHasSeenSpendingLimitIntro).not.toHaveBeenCalled()
    })

    it('starts nothing when the intro is dismissed', async () => {
      mockIsAllowlistAvailable = true
      const { user, setTxFlow } = await openAddPolicyDialog()

      await user.click(screen.getByTestId('add-policy-option-recipient-allowlist'))
      await user.click(await screen.findByRole('button', { name: 'Close' }))

      await waitFor(() => expect(screen.queryByTestId('recipient-allowlist-intro-dialog')).not.toBeInTheDocument())
      expect(setTxFlow).not.toHaveBeenCalled()
      expect(mockSetHasSeenAllowlistIntro).toHaveBeenCalledWith(true)
    })

    it('can be set up from the catalogue when the Space has no policies yet', async () => {
      mockIsAllowlistAvailable = true
      const { user } = renderWithUserEvent(<Policies policies={[]} />)

      await user.click(screen.getByRole('button', { name: 'Set policy: Recipient allowlist' }))

      expect(await screen.findByTestId('recipient-allowlist-intro-dialog')).toBeInTheDocument()
    })

    it('should open the intro again, when it has been seen, so the owner confirms every setup', async () => {
      mockIsAllowlistAvailable = true
      mockHasSeenAllowlistIntro = true
      const { user, setTxFlow } = await openAddPolicyDialog()

      await user.click(screen.getByTestId('add-policy-option-recipient-allowlist'))

      expect(await screen.findByTestId('recipient-allowlist-intro-dialog')).toBeInTheDocument()
      expect(setTxFlow).not.toHaveBeenCalled()
    })
  })

  describe('the intro storage keys', () => {
    it('remembers each intro under its own key', () => {
      render(<Policies />)

      const keys = mockUseLocalStorage.mock.calls.map(([key]) => key)

      expect(keys).toContain(SPENDING_LIMIT_INTRO_SEEN_KEY)
      expect(keys).toContain(PROPOSER_INTRO_SEEN_KEY)
      expect(keys).toContain(RECIPIENT_ALLOWLIST_INTRO_SEEN_KEY)
      expect(
        new Set([SPENDING_LIMIT_INTRO_SEEN_KEY, PROPOSER_INTRO_SEEN_KEY, RECIPIENT_ALLOWLIST_INTRO_SEEN_KEY]).size,
      ).toBe(3)
    })

    it('scopes the keys to the browser, not to a Safe or a chain', () => {
      render(<Policies />)

      for (const [key] of mockUseLocalStorage.mock.calls) {
        expect(key).not.toMatch(/0x[a-fA-F0-9]/)
        expect(key).not.toMatch(/\d+:/)
      }
    })
  })

  describe('the Something missing? tile', () => {
    const originalOpen = window.open
    const mockOpen = jest.fn()

    beforeEach(() => {
      window.open = mockOpen
    })

    afterAll(() => {
      window.open = originalOpen
    })

    it('opens the request-policy form in a popup window', async () => {
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(within(screen.getByTestId('policy-catalogue-tile-suggestion')).getByRole('button'))

      expect(mockOpen).toHaveBeenCalledTimes(1)
      expect(mockOpen.mock.calls[0][0]).toBe(REQUEST_POLICY_FORM_URL)
      expect(mockOpen.mock.calls[0][1]).toBe('_blank')

      const features = mockOpen.mock.calls[0][2]
      expect(features).toContain('popup=yes')
      expect(features).toContain(`width=${REQUEST_POLICY_FORM_WIDTH}`)
      expect(features).toContain(`height=${REQUEST_POLICY_FORM_HEIGHT}`)
      expect(features).toContain('noopener,noreferrer')
    })

    it('centres the popup over the current window', async () => {
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(within(screen.getByTestId('policy-catalogue-tile-suggestion')).getByRole('button'))

      const expectedLeft = window.screenX + (window.outerWidth - REQUEST_POLICY_FORM_WIDTH) / 2
      const expectedTop = window.screenY + (window.outerHeight - REQUEST_POLICY_FORM_HEIGHT) / 2
      expect(mockOpen.mock.calls[0][2]).toContain(`left=${Math.round(expectedLeft)},top=${Math.round(expectedTop)}`)
    })

    it('opens no intro dialog', async () => {
      const { user } = renderWithUserEvent(<Policies />)

      await user.click(within(screen.getByTestId('policy-catalogue-tile-suggestion')).getByRole('button'))

      expect(screen.queryByTestId('proposer-intro-dialog')).not.toBeInTheDocument()
      expect(screen.queryByTestId('spending-limit-intro-dialog')).not.toBeInTheDocument()
    })
  })

  /**
   * Reviewing what governs a workspace's Safes requires no signing capability, so the page is
   * readable without a connected wallet. This is what makes the page usable by someone auditing
   * the workspace rather than operating it.
   */
  describe('without a connected wallet', () => {
    it('should, when no wallet is connected and the space has no policies, render the catalogue', () => {
      mockUseWallet.mockReturnValue(null)

      render(<Policies />)

      expect(screen.getByTestId('policy-catalogue')).toBeInTheDocument()
    })

    it('should, when no wallet is connected and the space has policies, render the whole table', () => {
      mockUseWallet.mockReturnValue(null)

      render(<Policies policies={mockPolicies()} />)

      expect(screen.getByTestId('policies-list')).toBeInTheDocument()
      expect(screen.getAllByTestId('policy-cell-rule')).toHaveLength(mockPolicies().length)
      expect(screen.getByPlaceholderText('Search')).toBeInTheDocument()
    })
  })

  describe('populated mode', () => {
    it('should, when the space has policies, render the list instead of the catalogue', () => {
      render(<Policies policies={mockPolicies()} />)

      expect(screen.getByTestId('policies-list')).toBeInTheDocument()
      expect(screen.queryByTestId('policy-catalogue')).not.toBeInTheDocument()
    })

    it('should, when the last policy is revoked, render the catalogue again', () => {
      const { rerender } = render(<Policies policies={mockPolicies()} />)
      rerender(<Policies policies={[]} />)

      expect(screen.getByTestId('policy-catalogue')).toBeInTheDocument()
      expect(screen.queryByTestId('policies-list')).not.toBeInTheDocument()
    })

    it('should, when the policies are still loading, render the heading and the loading state only', () => {
      render(<Policies policies={[]} isLoading />)

      expect(screen.getByRole('heading', { name: 'Policies' })).toBeInTheDocument()
      expect(screen.getByTestId('policies-loading')).toHaveTextContent('Almost there…')
      expect(screen.queryByTestId('policy-catalogue')).not.toBeInTheDocument()
      expect(screen.queryByTestId('policies-list')).not.toBeInTheDocument()
    })

    it('should, when the policies failed to load, render the error state instead of the catalogue or the list', () => {
      render(<Policies policies={mockPolicies()} isError />)

      expect(screen.getByRole('alert')).toHaveTextContent('The website failed to load data. Please try again.')
      expect(screen.queryByTestId('policy-catalogue')).not.toBeInTheDocument()
      expect(screen.queryByTestId('policies-list')).not.toBeInTheDocument()
    })

    it('should, when Reload is clicked in the error state, ask the caller to reload', () => {
      const onRetry = jest.fn()

      render(<Policies policies={[]} isError onRetry={onRetry} />)
      fireEvent.click(screen.getByRole('button', { name: 'Reload' }))

      expect(onRetry).toHaveBeenCalledTimes(1)
    })

    it('should, when the policies failed to load and there is no reload handler, render no Reload button', () => {
      render(<Policies policies={[]} isError />)

      expect(screen.queryByRole('button', { name: 'Reload' })).not.toBeInTheDocument()
    })

    it('should, when Add policy is clicked and no handler is given, open the add policy dialog', async () => {
      const { user } = renderWithUserEvent(<Policies policies={mockPolicies()} />)

      await user.click(screen.getByTestId('add-policy-button'))

      expect(screen.getByTestId('add-policy-dialog')).toBeInTheDocument()
      expect(screen.queryByTestId('proposer-intro-dialog')).not.toBeInTheDocument()
    })

    it('should, when Add policy is clicked and a handler is given, call it instead of opening the dialog', async () => {
      const onAddPolicy = jest.fn()
      const { user } = renderWithUserEvent(<Policies policies={mockPolicies()} onAddPolicy={onAddPolicy} />)

      await user.click(screen.getByTestId('add-policy-button'))

      expect(onAddPolicy).toHaveBeenCalledTimes(1)
      expect(screen.queryByTestId('add-policy-dialog')).not.toBeInTheDocument()
    })

    it('should, when the proposer is picked in the add policy dialog, close it and start the proposer flow', async () => {
      mockHasSeenProposerIntro = true
      const setTxFlow = jest.fn()
      const { user } = renderWithUserEvent(
        <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
          <Policies policies={mockPolicies()} />
        </TxModalContext.Provider>,
      )

      await user.click(screen.getByTestId('add-policy-button'))
      await user.click(screen.getByTestId('add-policy-option-proposer'))

      await waitFor(() => expect(screen.queryByTestId('add-policy-dialog')).not.toBeInTheDocument())
      expect(setTxFlow).toHaveBeenCalledTimes(1)
      expect(setTxFlow.mock.calls[0][0].type).toBe(ProposerRoleFlow)
    })

    it('should, when the proposer is picked before its intro was seen, show the intro first', async () => {
      const { user } = renderWithUserEvent(<Policies policies={mockPolicies()} />)

      await user.click(screen.getByTestId('add-policy-button'))
      await user.click(screen.getByTestId('add-policy-option-proposer'))

      expect(await screen.findByTestId('proposer-intro-dialog')).toBeInTheDocument()
      expect(screen.queryByTestId('add-policy-dialog')).not.toBeInTheDocument()
    })

    it('should, when a spending limit is picked in the add policy dialog, start the spending limit flow', async () => {
      mockHasSeenSpendingLimitIntro = true
      const setTxFlow = jest.fn()
      const { user } = renderWithUserEvent(
        <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
          <Policies policies={mockPolicies()} />
        </TxModalContext.Provider>,
      )

      await user.click(screen.getByTestId('add-policy-button'))
      await user.click(screen.getByTestId('add-policy-option-spending-limit'))

      expect(setTxFlow).toHaveBeenCalledTimes(1)
      expect(setTxFlow.mock.calls[0][0]).toMatchObject({ type: SpendingLimitFlow })
    })

    it('should, when a proposer row is clicked and no handler is given, open the proposer drawer', () => {
      const proposerPolicy = asActivePolicy(mockProposerPolicy())

      render(<Policies policies={[proposerPolicy]} />)
      fireEvent.click(screen.getByRole('button', { name: 'Open Proposer for 0x8675...a19b' }))

      expect(screen.getByText('Proposer role')).toBeInTheDocument()
    })

    it('should, when a spending limit row is clicked, open its side panel', () => {
      render(<Policies policies={[mockActiveSpendingLimit()]} />)
      fireEvent.click(screen.getByRole('button', { name: /^Open Spending limit/ }))

      expect(screen.getByRole('dialog', { name: 'Spending limit' })).toBeInTheDocument()
    })

    it('should, when an active allowlist row is clicked, open its side panel', () => {
      render(<Policies policies={[mockActiveAllowlist()]} />)
      fireEvent.click(screen.getAllByTestId('policy-open-button')[0])

      expect(screen.getByRole('dialog', { name: 'Allowlist' })).toBeInTheDocument()
    })

    it('should, when the request for the proposers of the Safe fails, disable Edit in the panel of an active allowlist without saying why', async () => {
      mockWallet()
      const requestedProposers = jest.fn()
      server.use(
        http.get(`${GATEWAY_URL}/v2/chains/1/delegates`, () => {
          requestedProposers()
          return new HttpResponse(null, { status: 500 })
        }),
      )
      const { user } = renderWithUserEvent(<Policies policies={[mockActiveAllowlist()]} />)

      await user.click(screen.getByTestId('policy-open-button'))
      await waitFor(() => expect(requestedProposers).toHaveBeenCalledTimes(1))
      await advanceClock(1_000)

      expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
      expect(
        screen.queryByText('Only signers and proposers of this Safe account can edit this allowlist.'),
      ).not.toBeInTheDocument()
    })

    it('should confirm an allowlist that turns up while the page is open, the first time its panel opens', async () => {
      const { rerender, user } = renderWithUserEvent(<Policies policies={[]} />)
      rerender(<Policies policies={[mockActiveAllowlist()]} />)

      await user.click(screen.getByTestId('policy-open-button'))
      expect(screen.getByText('Your allowlist is now active')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Close' }))
      await user.click(screen.getByTestId('policy-open-button'))
      expect(screen.queryByText('Your allowlist is now active')).not.toBeInTheDocument()
    })

    it('should not confirm an allowlist that was there when the page loaded', () => {
      render(<Policies policies={[mockActiveAllowlist()]} />)
      fireEvent.click(screen.getByTestId('policy-open-button'))

      expect(screen.queryByText('Your allowlist is now active')).not.toBeInTheDocument()
    })

    it('should, when a pending allowlist row is clicked, open the panel in its pending state', () => {
      mockUsePendingPolicyTransaction.mockReturnValue({ confirmedBy: [] })
      render(<Policies policies={[mockPendingAllowlist()]} />)
      fireEvent.click(screen.getAllByTestId('policy-open-button')[0])

      expect(screen.getByRole('dialog', { name: 'Allowlist' })).toBeInTheDocument()
    })

    it('should, when the row of an executed apply leaves the list, show the allowlist in force in its panel', () => {
      mockUsePendingPolicyTransaction.mockReturnValue({ confirmedBy: [], outcome: 'executed' })
      const live = { ...mockActiveAllowlist(), id: toAllowlistId(mockActiveAllowlist().safe) }
      const apply = asAllowlistChangeRow(live, mockPendingAllowlist({ operation: 'update', step: 'apply' }))
      const { rerender } = render(<Policies policies={[live, apply]} />)
      fireEvent.click(screen.getByRole('button', { name: /^Open Allowlist edit/ }))

      rerender(<Policies policies={[live]} />)

      expect(
        within(screen.getByRole('dialog', { name: 'Allowlist' })).getByTestId('allowlist-status-tags'),
      ).toHaveTextContent(/^Active$/)
    })

    it('should, when the row of a deleted request leaves the list, keep its panel to say why', () => {
      mockUsePendingPolicyTransaction.mockReturnValue({ confirmedBy: [], outcome: 'deleted' })
      const live = { ...mockActiveAllowlist(), id: toAllowlistId(mockActiveAllowlist().safe) }
      const request = asAllowlistChangeRow(live, mockPendingAllowlist({ operation: 'update', step: 'request' }))
      const { rerender } = render(<Policies policies={[live, request]} />)
      fireEvent.click(screen.getByRole('button', { name: /^Open Allowlist edit/ }))

      rerender(<Policies policies={[live]} />)

      expect(screen.getByText('The transaction was deleted.')).toBeInTheDocument()
    })

    it('should, when CGW drops the applied removal before the rules in force, show the guard removal in its panel', () => {
      const live = { ...mockActiveAllowlist(), id: toAllowlistId(mockActiveAllowlist().safe) }
      const removal = asAllowlistChangeRow(live, mockAllowlistRemovalScheduled())
      const guardRemoval = asAllowlistChangeRow(live, mockAllowlistAwaitingGuardRemoval())
      const { rerender } = render(<Policies policies={[live, removal]} />)
      fireEvent.click(screen.getByRole('button', { name: /^Open Allowlist removal/ }))

      rerender(<Policies policies={[live]} />)
      rerender(<Policies policies={[guardRemoval]} />)

      expect(
        within(screen.getByRole('dialog', { name: 'Allowlist' })).getByTestId('allowlist-status-tags'),
      ).toHaveTextContent(/Guard removal/)
    })

    it('should hold one open panel at a time, so a second row replaces the first', () => {
      render(<Policies policies={[asActivePolicy(mockProposerPolicy()), mockActiveSpendingLimit()]} />)
      const [proposerRow, spendingLimitRow] = screen.getAllByTestId('policy-open-button')

      fireEvent.click(proposerRow)
      expect(screen.getByRole('dialog', { name: 'Proposer role' })).toBeInTheDocument()

      // The open drawer makes the row behind it inert, so the click goes to the element itself.
      fireEvent.click(spendingLimitRow)

      expect(screen.getByRole('dialog', { name: 'Spending limit' })).toBeInTheDocument()
      expect(screen.queryByRole('dialog', { name: 'Proposer role' })).not.toBeInTheDocument()
    })

    it('should, when View allowlist is clicked in the panel of a blocked spending limit, open the panel of that allowlist', async () => {
      const { user } = renderWithUserEvent(<Policies policies={[mockActiveAllowlist(), mockBlockedSpendingLimit()]} />)
      await user.click(screen.getByRole('button', { name: /^Open Spending limit/ }))

      await user.click(screen.getByRole('button', { name: 'View allowlist' }))

      expect(screen.getByRole('dialog', { name: 'Allowlist' })).toBeInTheDocument()
      expect(screen.queryByRole('dialog', { name: 'Spending limit' })).not.toBeInTheDocument()
    })

    it('should refresh the open panel when the policy is refetched', () => {
      const spendingLimit = mockActiveSpendingLimit()
      const { rerender } = render(<Policies policies={[spendingLimit]} />)
      fireEvent.click(screen.getAllByTestId('policy-open-button')[0])

      expect(screen.getByRole('dialog', { name: 'Spending limit' })).toBeInTheDocument()
      expect(screen.queryByText('Spender 2')).not.toBeInTheDocument()

      rerender(<Policies policies={[{ ...asActivePolicy(mockMultiSpenderPolicy()), id: spendingLimit.id }]} />)

      expect(screen.getByText('Spender 2')).toBeInTheDocument()
    })

    it('should close the open panel when its policy leaves the response', () => {
      const { rerender } = render(<Policies policies={[mockActiveSpendingLimit()]} />)
      fireEvent.click(screen.getAllByTestId('policy-open-button')[0])

      expect(screen.getByRole('dialog', { name: 'Spending limit' })).toBeInTheDocument()

      rerender(<Policies policies={[]} />)

      expect(screen.queryByRole('dialog', { name: 'Spending limit' })).not.toBeInTheDocument()
    })

    describe('a pending spending limit', () => {
      beforeEach(() => {
        mockUsePendingPolicyTransaction.mockReturnValue({ confirmedBy: [] })
      })

      it('should, when its row is clicked, open the side panel in its pending state', () => {
        render(<Policies policies={[mockPendingPolicy()]} />)
        fireEvent.click(screen.getByRole('button', { name: /^Open Spending limit/ }))

        expect(screen.getByRole('dialog', { name: 'Spending limit' })).toBeInTheDocument()
        expect(screen.getByText('Pending signatures')).toBeInTheDocument()
      })

      it('should, for a row already executed and waiting for the indexer, open the panel as executed', () => {
        render(<Policies policies={[mockActivatingPolicy()]} />)
        fireEvent.click(screen.getByRole('button', { name: /^Open Spending limit/ }))

        expect(screen.getByRole('dialog', { name: 'Spending limit' })).toBeInTheDocument()
        expect(screen.getByText('The transaction was executed.')).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Review transaction' })).not.toBeInTheDocument()
      })

      it('should keep its panel open after the row leaves the queue, so the panel can say why', () => {
        const { rerender } = render(<Policies policies={[mockPendingPolicy()]} />)
        fireEvent.click(screen.getByRole('button', { name: /^Open Spending limit/ }))

        mockUsePendingPolicyTransaction.mockReturnValue({ confirmedBy: [], outcome: 'deleted' })
        rerender(<Policies policies={[asActivePolicy(mockProposerPolicy())]} />)

        expect(screen.getByRole('dialog', { name: 'Spending limit' })).toBeInTheDocument()
        expect(screen.getByText('The transaction was deleted.')).toBeInTheDocument()
      })

      it('should keep its panel open once the row turns activating, and say it was executed', () => {
        const { rerender } = render(<Policies policies={[mockPendingPolicy()]} />)
        fireEvent.click(screen.getByRole('button', { name: /^Open Spending limit/ }))

        mockUsePendingPolicyTransaction.mockReturnValue({ confirmedBy: [], outcome: 'executed' })
        rerender(<Policies policies={[mockActivatingPolicy()]} />)

        expect(screen.getByRole('dialog', { name: 'Spending limit' })).toBeInTheDocument()
        expect(screen.getByText('The transaction was executed.')).toBeInTheDocument()
      })
    })

    it('should, when a table row is clicked, report the policy it belongs to', () => {
      const onSelectPolicy = jest.fn()
      const proposerPolicy = asActivePolicy(mockProposerPolicy())

      render(<Policies policies={[proposerPolicy]} onSelectPolicy={onSelectPolicy} />)
      fireEvent.click(screen.getByRole('button', { name: 'Open Proposer for 0x8675...a19b' }))

      expect(onSelectPolicy).toHaveBeenCalledWith(proposerPolicy)
    })
  })

  describe('starting the spending limit flow', () => {
    const renderWithTxModal = () => {
      const setTxFlow = jest.fn()
      const value: TxModalContextType = { txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }
      const utils = renderWithUserEvent(
        <TxModalContext.Provider value={value}>
          <Policies />
        </TxModalContext.Provider>,
      )
      return { ...utils, setTxFlow }
    }

    it('opens the flow when the intro is confirmed', async () => {
      const { user, setTxFlow } = renderWithTxModal()

      await user.click(screen.getByRole('button', { name: /Spending limit/ }))
      await user.click(screen.getByRole('button', { name: 'Set up spending limit' }))

      expect(setTxFlow).toHaveBeenCalledTimes(1)
      expect(setTxFlow.mock.calls[0][0]).toMatchObject({ type: SpendingLimitFlow })
    })

    it('opens the flow straight from the tile once the intro has been shown', async () => {
      mockHasSeenSpendingLimitIntro = true
      const { user, setTxFlow } = renderWithTxModal()

      await user.click(screen.getByRole('button', { name: /Spending limit/ }))

      expect(setTxFlow).toHaveBeenCalledTimes(1)
      expect(setTxFlow.mock.calls[0][0]).toMatchObject({ type: SpendingLimitFlow })
    })
  })

  describe('a plan that does not include policies', () => {
    it('should, when the plan is given, render the upsell banner naming the workspace and the plan', () => {
      render(<Policies locked={{ ...mockStarterPlan, onUpgrade: jest.fn() }} />)

      expect(screen.getByTestId('policy-upsell-banner')).toHaveTextContent('Acme Inc is on Starter')
      expect(screen.getByRole('button', { name: /Upgrade to Business/ })).toBeInTheDocument()
    })

    it('should, when no plan is given, render no banner', () => {
      render(<Policies />)

      expect(screen.queryByTestId('policy-upsell-banner')).not.toBeInTheDocument()
    })

    it('should, when the banner button is clicked, call onUpgrade', async () => {
      const onUpgrade = jest.fn()
      const { user } = renderWithUserEvent(<Policies locked={{ ...mockStarterPlan, onUpgrade }} />)

      await user.click(screen.getByRole('button', { name: /Upgrade to Business/ }))

      expect(onUpgrade).toHaveBeenCalledTimes(1)
    })

    it('should, when a locked tile is clicked, call onUpgrade and open no intro dialog', async () => {
      const onUpgrade = jest.fn()
      const { user } = renderWithUserEvent(<Policies locked={{ ...mockStarterPlan, onUpgrade }} />)

      await user.click(within(screen.getByTestId('policy-catalogue-tile-proposer')).getByRole('button'))

      expect(onUpgrade).toHaveBeenCalledTimes(1)
      expect(screen.queryByTestId('proposer-intro-dialog')).not.toBeInTheDocument()
    })

    it('should, when the workspace has policies, keep listing them under the banner', () => {
      render(<Policies policies={mockPolicies()} locked={{ ...mockStarterPlan, onUpgrade: jest.fn() }} />)

      expect(screen.getByTestId('policy-upsell-banner')).toBeInTheDocument()
      expect(screen.getByTestId('policies-list')).toBeInTheDocument()
      expect(screen.queryByTestId('policy-catalogue')).not.toBeInTheDocument()
    })

    it('should, when the plan does not include a policy, disable it in the add policy dialog', async () => {
      const onUpgrade = jest.fn()
      const { user } = renderWithUserEvent(
        <Policies policies={mockPolicies()} locked={{ ...mockStarterPlan, onUpgrade }} />,
      )

      await user.click(screen.getByTestId('add-policy-button'))
      await user.click(screen.getByTestId('add-policy-option-proposer'))

      expect(screen.getByTestId('add-policy-option-proposer')).toHaveAttribute('aria-disabled', 'true')
      expect(screen.getByTestId('add-policy-option-spending-limit')).toHaveAttribute('aria-disabled', 'true')
      expect(screen.getByTestId('add-policy-option-suggestion')).not.toHaveAttribute('aria-disabled')
      expect(screen.getByTestId('add-policy-dialog')).toBeInTheDocument()
      expect(screen.queryByTestId('proposer-intro-dialog')).not.toBeInTheDocument()
      expect(onUpgrade).not.toHaveBeenCalled()
    })

    it('should, when the plan does not include the recipient allowlist, disable it in the add policy dialog', async () => {
      mockIsAllowlistAvailable = true
      const onUpgrade = jest.fn()
      const { user } = renderWithUserEvent(
        <Policies policies={mockPolicies()} locked={{ ...mockStarterPlan, onUpgrade }} />,
      )

      await user.click(screen.getByTestId('add-policy-button'))
      await user.click(screen.getByTestId('add-policy-option-recipient-allowlist'))

      expect(screen.getByTestId('add-policy-option-recipient-allowlist')).toHaveAttribute('aria-disabled', 'true')
      expect(screen.queryByTestId('recipient-allowlist-intro-dialog')).not.toBeInTheDocument()
    })

    it('should, when the plan does not include the recipient allowlist, lead its catalogue tile to the upgrade', async () => {
      mockIsAllowlistAvailable = true
      const onUpgrade = jest.fn()
      const { user } = renderWithUserEvent(<Policies locked={{ ...mockStarterPlan, onUpgrade }} />)

      await user.click(within(screen.getByTestId('policy-catalogue-tile-recipient-allowlist')).getByRole('button'))

      expect(onUpgrade).toHaveBeenCalledTimes(1)
      expect(screen.queryByTestId('recipient-allowlist-intro-dialog')).not.toBeInTheDocument()
    })

    it('should, when the plan does not include the recipient allowlist, disable Edit and Remove in the panel of an active allowlist and ask a signer for the upgrade', async () => {
      const policy = mockActiveAllowlist()
      mockWallet()
      mockUseSpaceSafes.mockReturnValue({
        allSafes: [
          safeItemBuilder()
            .with({ chainId: policy.safe.chainId, address: policy.safe.address, isReadOnly: false })
            .build(),
        ],
        isLoading: false,
        isError: false,
        error: undefined,
        refetch: jest.fn(),
        isUninitialized: false,
      })
      const { user } = renderWithUserEvent(
        <Policies policies={[policy]} locked={{ ...mockStarterPlan, onUpgrade: jest.fn() }} />,
      )

      await user.click(screen.getByTestId('policy-open-button'))

      expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled()
      expect(screen.getByText('Upgrade to Business to edit or remove the recipient allowlist.')).toBeInTheDocument()
    })

    it('should, when the plan locks only spending limits, keep Edit and Remove enabled for a signer in the panel of an active allowlist', async () => {
      const policy = mockActiveAllowlist()
      mockWallet()
      mockUseSpaceSafes.mockReturnValue({
        allSafes: [
          safeItemBuilder()
            .with({ chainId: policy.safe.chainId, address: policy.safe.address, isReadOnly: false })
            .build(),
        ],
        isLoading: false,
        isError: false,
        error: undefined,
        refetch: jest.fn(),
        isUninitialized: false,
      })
      const { user } = renderWithUserEvent(
        <Policies
          policies={[policy]}
          locked={{ ...mockStarterPlan, lockedPolicies: ['spending-limit'], onUpgrade: jest.fn() }}
        />,
      )

      await user.click(screen.getByTestId('policy-open-button'))

      expect(screen.getByRole('button', { name: 'Edit' })).toBeEnabled()
      expect(screen.getByRole('button', { name: 'Remove' })).toBeEnabled()
    })

    it('should, when a policy the plan includes is picked in the add policy dialog, open its intro dialog', async () => {
      const onUpgrade = jest.fn()
      const { user } = renderWithUserEvent(
        <Policies
          policies={mockPolicies()}
          locked={{ ...mockStarterPlan, lockedPolicies: ['spending-limit'], onUpgrade }}
        />,
      )

      await user.click(screen.getByTestId('add-policy-button'))
      await user.click(screen.getByTestId('add-policy-option-proposer'))

      expect(await screen.findByTestId('proposer-intro-dialog')).toBeInTheDocument()
      expect(onUpgrade).not.toHaveBeenCalled()
    })
  })

  describe('editing a spending limit', () => {
    it('opens the edit flow for the Safe whose panel is open, and leaves the panel mounted', async () => {
      const policy = mockActiveSpendingLimit()
      mockWallet()
      mockSignerOf(policy)
      const setTxFlow = jest.fn()
      const { user } = renderWithUserEvent(
        <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
          <Policies policies={[policy]} />
        </TxModalContext.Provider>,
      )

      await user.click(screen.getByRole('button', { name: /^Open Spending limit/ }))
      await user.click(screen.getByRole('button', { name: 'Edit' }))

      expect(setTxFlow).toHaveBeenCalledTimes(1)
      expect(setTxFlow.mock.calls[0][0].type).toBe(EditSpendingLimitFlow)
      expect(setTxFlow.mock.calls[0][0].props.safe).toEqual(policy.safe)
      // Left open rather than closed, so cancelling the flow lands back on the panel.
      expect(screen.getByRole('dialog', { name: 'Spending limit' })).toBeInTheDocument()
    })

    it('keeps Edit disabled and points to the upgrade while the plan locks spending limits', async () => {
      const policy = mockActiveSpendingLimit()
      mockWallet()
      mockSignerOf(policy)
      const setTxFlow = jest.fn()
      const { user } = renderWithUserEvent(
        <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
          <Policies policies={[policy]} locked={{ ...mockStarterPlan, onUpgrade: jest.fn() }} />
        </TxModalContext.Provider>,
      )

      await user.click(screen.getByRole('button', { name: /^Open Spending limit/ }))

      expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
      expect(screen.getByText('Upgrade to Business to edit spending limits.')).toBeInTheDocument()
      expect(setTxFlow).not.toHaveBeenCalled()
    })

    it('keeps Add module disabled and points to the upgrade while the plan locks spending limits', async () => {
      const policy = asActivePolicy(mockUnenforcedPolicy())
      mockWallet()
      mockSignerOf(policy)
      const setTxFlow = jest.fn()
      const { user } = renderWithUserEvent(
        <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
          <Policies policies={[policy]} locked={{ ...mockStarterPlan, onUpgrade: jest.fn() }} />
        </TxModalContext.Provider>,
      )

      await user.click(screen.getByRole('button', { name: /^Open Spending limit/ }))

      expect(screen.getByRole('button', { name: 'Add module' })).toBeDisabled()
      expect(screen.getByText('Upgrade to Business to add the module.')).toBeInTheDocument()
      expect(setTxFlow).not.toHaveBeenCalled()
    })

    it('keeps Edit available when only proposers are locked', async () => {
      const policy = mockActiveSpendingLimit()
      mockWallet()
      mockSignerOf(policy)
      const { user } = renderWithUserEvent(
        <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow: jest.fn(), setFullWidth: jest.fn() }}>
          <Policies
            policies={[policy]}
            locked={{ ...mockStarterPlan, lockedPolicies: ['proposer'], onUpgrade: jest.fn() }}
          />
        </TxModalContext.Provider>,
      )

      await user.click(screen.getByRole('button', { name: /^Open Spending limit/ }))

      expect(screen.getByRole('button', { name: 'Edit' })).toBeEnabled()
    })

    it('hides the panel while a flow is open, as the pending panel does', async () => {
      const policy = mockActiveSpendingLimit()
      mockWallet()
      mockSignerOf(policy)
      const { user } = renderWithUserEvent(
        <TxModalContext.Provider value={{ txFlow: <div />, setTxFlow: jest.fn(), setFullWidth: jest.fn() }}>
          <Policies policies={[policy]} />
        </TxModalContext.Provider>,
      )

      await user.click(screen.getByRole('button', { name: /^Open Spending limit/ }))

      expect(screen.queryByRole('dialog', { name: 'Spending limit' })).not.toBeInTheDocument()
    })

    it('hides the allowlist panel while a flow is open', () => {
      render(
        <TxModalContext.Provider value={{ txFlow: <div />, setTxFlow: jest.fn(), setFullWidth: jest.fn() }}>
          <Policies policies={[mockActiveAllowlist()]} />
        </TxModalContext.Provider>,
      )
      fireEvent.click(screen.getAllByTestId('policy-open-button')[0])

      expect(screen.queryByRole('dialog', { name: 'Allowlist' })).not.toBeInTheDocument()
    })
  })
})

type PageProps = ComponentProps<typeof Policies>
type Allowlist = ReturnType<typeof mockActiveAllowlist>
type AllowlistRow = Extract<Policy, { type: 'allowlist' }>

const renderPolicies = (props: PageProps) => {
  const setTxFlow = jest.fn()
  const page = (pageProps: PageProps) => (
    <TxModalContext.Provider value={{ txFlow: undefined, setTxFlow, setFullWidth: jest.fn() }}>
      <Policies {...pageProps} />
    </TxModalContext.Provider>
  )
  const view = renderWithUserEvent(page(props))

  return { ...view, setTxFlow, refetchWith: (next: Partial<PageProps>) => view.rerender(page({ ...props, ...next })) }
}

const randomHash = () => faker.string.hexadecimal({ length: 64, casing: 'lower' })

const txIdOf = ({ safe }: Pick<Policy, 'safe'>, safeTxHash: string) => `multisig_${safe.address}_${safeTxHash}`

const liveAllowlist = (): Allowlist => ({ ...mockActiveAllowlist(), id: toAllowlistId(mockActiveAllowlist().safe) })

const editInDelay = (live: Allowlist) => withChangeRoot(asAllowlistChangeRow(live, mockAllowlistChangePending()))

const editReadyToApply = (live: Allowlist) =>
  withChangeRoot(asAllowlistChangeRow(live, mockReadyToApplyAllowlist('update')))

const queuedChange = (live: Allowlist, overrides: Partial<QueuedAllowlistPolicy>) =>
  asAllowlistChangeRow(live, mockPendingAllowlist(overrides))

const applyRequestOf = (
  change: Policy,
  configurations: ApplyAllowlistFlowData['configurations'] = [],
): ReadonlyMap<string, ApplyAllowlistFlowData> =>
  new Map([
    [
      change.id,
      {
        chainId: change.safe.chainId,
        safeAddress: change.safe.address,
        guardAddress: POLICY_GUARD,
        operation: 'update',
        configurations,
      },
    ],
  ])

const ROW = {
  inForce: /^Open Allowlist for/,
  edit: /^Open Allowlist edit/,
  cancel: /^Open Allowlist cancel edit/,
  guardRemoval: /^Open Allowlist guard removal/,
}

const openPanelOf = (row: RegExp) => fireEvent.click(screen.getByRole('button', { name: row }))

const allowlistPanel = () => screen.getByRole('dialog', { name: 'Allowlist' })

const panelTags = () => within(allowlistPanel()).getByTestId('allowlist-status-tags')

const openedFlow = <Props,>(setTxFlow: jest.Mock): ReactElement<Props> => setTxFlow.mock.lastCall?.[0]

const submitOpenedFlow = (setTxFlow: jest.Mock, submitted: SubmitCallbackProps) =>
  act(() => openedFlow<{ onSubmit: SubmitCallback }>(setTxFlow).props.onSubmit(submitted))

const connectSignerOf = (policy: Pick<Policy, 'safe'>) => {
  resetPageMocks()
  mockWallet()
  mockSignerOf(policy)
  mockUsePendingPolicyTransaction.mockReturnValue({ confirmedBy: [] })
  server.use(http.get(`${GATEWAY_URL}/v2/chains/:chainId/delegates`, () => HttpResponse.json({ results: [] })))
}

type FlowFromPanel = {
  props: PageProps
  row: RegExp
  action: string
  listedWith: (safeTxHash: string) => Policy[]
  tags: RegExp
}

const FLOWS_FROM_A_PANEL: Array<[string, (live: Allowlist) => FlowFromPanel]> = [
  [
    'the request of an edit',
    (live) => ({
      props: { policies: [live] },
      row: ROW.inForce,
      action: 'Edit',
      listedWith: (safeTxHash) => [live, queuedChange(live, { operation: 'update', step: 'request', safeTxHash })],
      tags: /^EditPending · 1\/2$/,
    }),
  ],
  [
    'the request of a removal',
    (live) => ({
      props: { policies: [live] },
      row: ROW.inForce,
      action: 'Remove',
      listedWith: (safeTxHash) => [
        live,
        queuedChange(live, { ...mockPendingAllowlistRemoval(), step: 'request', safeTxHash }),
      ],
      tags: /^RemovalPending · 1\/2$/,
    }),
  ],
  [
    'the apply of an edit',
    (live) => {
      const edit = editReadyToApply(live)
      return {
        props: { policies: [live, edit], allowlistApplyRequests: applyRequestOf(edit) },
        row: ROW.edit,
        action: 'Review transaction',
        listedWith: (safeTxHash) => [live, queuedChange(live, { operation: 'update', step: 'apply', safeTxHash })],
        tags: /^EditApply pending · 1\/2$/,
      }
    },
  ],
  [
    'the cancel of an edit',
    (live) => {
      const edit = editInDelay(live)
      return {
        props: { policies: [live, edit] },
        row: ROW.edit,
        action: 'Cancel edit',
        listedWith: (safeTxHash) => [live, edit, mockAllowlistCancel(edit, { safeTxHash })],
        tags: /^Cancel editPending · 1\/2$/,
      }
    },
  ],
  [
    'the cancel of a queued apply',
    (live) => {
      const apply = withChangeRoot(queuedChange(live, { operation: 'update', step: 'apply' }))
      return {
        props: { policies: [live, apply] },
        row: ROW.edit,
        action: 'Cancel edit',
        listedWith: (safeTxHash) => [live, apply, mockAllowlistCancel(apply, { safeTxHash })],
        tags: /^Cancel editPending · 1\/2$/,
      }
    },
  ],
  [
    'the removal of the guard',
    (live) => ({
      props: { policies: [{ ...mockAllowlistAwaitingGuardRemoval(), id: live.id }] },
      row: ROW.guardRemoval,
      action: 'Remove guard',
      listedWith: (safeTxHash) => [queuedChange(live, { step: 'remove-guard', data: { entries: [] }, safeTxHash })],
      tags: /^Guard removalPending · 1\/2$/,
    }),
  ],
]

describe('Policies, after a signer of the Safe submits an allowlist transaction', () => {
  beforeEach(() => connectSignerOf(liveAllowlist()))

  it.each(FLOWS_FROM_A_PANEL)('should, when %s is submitted from a panel, close that panel', async (_, build) => {
    const live = liveAllowlist()
    const { props, row, action } = build(live)
    const { user, setTxFlow } = renderPolicies(props)
    openPanelOf(row)
    await user.click(within(allowlistPanel()).getByRole('button', { name: action }))

    submitOpenedFlow(setTxFlow, { txId: txIdOf(live, randomHash()) })

    expect(screen.queryByRole('dialog', { name: 'Allowlist' })).not.toBeInTheDocument()
  })

  it.each(FLOWS_FROM_A_PANEL)(
    'should, when %s is submitted from a panel, open the panel of the row of that transaction once the table lists it',
    async (_, build) => {
      const live = liveAllowlist()
      const safeTxHash = randomHash()
      const { props, row, action, listedWith, tags } = build(live)
      const { user, setTxFlow, refetchWith } = renderPolicies(props)
      openPanelOf(row)
      await user.click(within(allowlistPanel()).getByRole('button', { name: action }))
      submitOpenedFlow(setTxFlow, { txId: txIdOf(live, safeTxHash) })

      refetchWith({ policies: listedWith(safeTxHash) })

      expect(panelTags()).toHaveTextContent(tags)
    },
  )

  it('should, when an edit is submitted from the panel of a just activated allowlist, not confirm the allowlist again', async () => {
    const live = liveAllowlist()
    const { user, setTxFlow, refetchWith } = renderPolicies({ policies: [] })
    refetchWith({ policies: [live] })
    openPanelOf(ROW.inForce)
    await user.click(within(allowlistPanel()).getByRole('button', { name: 'Edit' }))
    submitOpenedFlow(setTxFlow, { txId: txIdOf(live, randomHash()) })

    openPanelOf(ROW.inForce)

    expect(screen.queryByText('Your allowlist is now active')).not.toBeInTheDocument()
  })

  it('should, when the setup of an allowlist is submitted, open the panel of the setup once the table lists it', async () => {
    mockIsAllowlistAvailable = true
    mockUseWallet.mockReturnValue(null)
    const safeTxHash = randomHash()
    const setup = mockPendingAllowlist({ appliesOnExecution: true, safeTxHash })
    const { user, setTxFlow, refetchWith } = renderPolicies({ policies: mockPolicies() })
    await user.click(screen.getByTestId('add-policy-button'))
    await user.click(screen.getByTestId('add-policy-option-recipient-allowlist'))
    await user.click(await screen.findByRole('checkbox', { name: /I understand that anything not allowed/ }))
    await user.click(screen.getByRole('button', { name: 'Set up allowlist' }))
    submitOpenedFlow(setTxFlow, { txId: txIdOf(setup, safeTxHash) })

    refetchWith({ policies: [...mockPolicies(), setup] })

    expect(panelTags()).toHaveTextContent(/^SetupPending · 1\/2$/)
  })

  it('should, when the cancel of an edit is submitted and the table lists neither the cancel nor the edit any more, show no panel', async () => {
    const live = liveAllowlist()
    const { user, setTxFlow, refetchWith } = renderPolicies({ policies: [live, editInDelay(live)] })
    openPanelOf(ROW.edit)
    await user.click(within(allowlistPanel()).getByRole('button', { name: 'Cancel edit' }))
    submitOpenedFlow(setTxFlow, { txId: txIdOf(live, randomHash()) })

    refetchWith({ policies: [live] })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('should, when the panel of the row of the transaction was closed, leave it closed when the table is refetched', async () => {
    const live = liveAllowlist()
    const safeTxHash = randomHash()
    const edit = queuedChange(live, { operation: 'update', step: 'request', safeTxHash })
    const { user, setTxFlow, refetchWith } = renderPolicies({ policies: [live] })
    openPanelOf(ROW.inForce)
    await user.click(within(allowlistPanel()).getByRole('button', { name: 'Edit' }))
    submitOpenedFlow(setTxFlow, { txId: txIdOf(live, safeTxHash) })
    refetchWith({ policies: [live, edit] })
    await user.click(within(allowlistPanel()).getByRole('button', { name: 'Close' }))

    refetchWith({ policies: [live, { ...edit }] })

    expect(screen.queryByRole('dialog', { name: 'Allowlist' })).not.toBeInTheDocument()
  })

  it('should, when another panel was opened before the table lists the transaction, keep that panel open', async () => {
    const live = liveAllowlist()
    const safeTxHash = randomHash()
    const edit = queuedChange(live, { operation: 'update', step: 'request', safeTxHash })
    const { user, setTxFlow, refetchWith } = renderPolicies({ policies: [live] })
    openPanelOf(ROW.inForce)
    await user.click(within(allowlistPanel()).getByRole('button', { name: 'Edit' }))
    submitOpenedFlow(setTxFlow, { txId: txIdOf(live, safeTxHash) })
    openPanelOf(ROW.inForce)

    refetchWith({ policies: [live, edit] })

    expect(panelTags()).toHaveTextContent(/^Active$/)
  })

  it.each([
    ['no transaction id', {}],
    ['the id of a module transaction', { txId: `module_${faker.finance.ethereumAddress()}_i${randomHash()}` }],
  ])('should, when a flow is submitted with %s, keep the open panel as it is', async (_, submitted) => {
    const live = liveAllowlist()
    const { user, setTxFlow } = renderPolicies({ policies: [live] })
    openPanelOf(ROW.inForce)
    await user.click(within(allowlistPanel()).getByRole('button', { name: 'Edit' }))

    submitOpenedFlow(setTxFlow, submitted)

    expect(panelTags()).toHaveTextContent(/^Active$/)
  })
})

describe('Policies, for a signer of the Safe, with the cancel of an allowlist edit in the table', () => {
  beforeEach(() => connectSignerOf(liveAllowlist()))

  it('should, when the row of an executed cancel leaves the list because CGW served it, close its panel', () => {
    const live = liveAllowlist()
    const edit = editInDelay(live)
    const cancel = { ...mockAllowlistCancel(edit), status: 'activating' as const }
    const { refetchWith } = renderPolicies({ policies: [live, edit, cancel] })
    openPanelOf(ROW.cancel)

    refetchWith({ policies: [live], servedRows: new Set([toQueuedRowKey(cancel)]) })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('should, when the row of a deleted cancel leaves the list, keep its panel to say why', () => {
    const live = liveAllowlist()
    const edit = editInDelay(live)
    const { refetchWith } = renderPolicies({ policies: [live, edit, mockAllowlistCancel(edit)] })
    openPanelOf(ROW.cancel)

    mockUsePendingPolicyTransaction.mockReturnValue({ confirmedBy: [], outcome: 'deleted' })
    refetchWith({ policies: [live, edit] })

    expect(within(allowlistPanel()).getByText('The transaction was deleted.')).toBeInTheDocument()
    expect(panelTags()).toHaveTextContent(/^Cancel edit/)
  })

  it.each<[string, (live: Allowlist) => AllowlistRow]>([
    ['an edit in delay', editInDelay],
    [
      'the queued apply of an edit',
      (live) => withChangeRoot(queuedChange(live, { operation: 'update', step: 'apply' })),
    ],
  ])('should, when View cancel is clicked in the panel of %s, open the panel of its cancel', async (_, build) => {
    const live = liveAllowlist()
    const edit = build(live)
    const { user } = renderPolicies({ policies: [live, edit, mockAllowlistCancel(edit)] })
    openPanelOf(ROW.edit)

    await user.click(within(allowlistPanel()).getByRole('button', { name: 'View cancel' }))

    expect(panelTags()).toHaveTextContent(/^Cancel editPending · 1\/2$/)
  })

  it('should, when a signer reviews the cancel, give the review the rules that CGW stored for the edit it stops', async () => {
    const live = liveAllowlist()
    const edit = editInDelay(live)
    const storedForEdit = [
      erc20TransferConfiguration(faker.finance.ethereumAddress(), [faker.finance.ethereumAddress()]),
    ]
    mockUsePendingPolicyTransaction.mockReturnValue({ confirmedBy: [], txSummary: safeTxSummaryBuilder().build() })
    const { user, setTxFlow } = renderPolicies({
      policies: [live, edit, mockAllowlistCancel(edit)],
      allowlistApplyRequests: applyRequestOf(edit, storedForEdit),
    })
    openPanelOf(ROW.cancel)

    await user.click(within(allowlistPanel()).getByRole('button', { name: 'Review transaction' }))

    const review = openedFlow<ConfirmAllowlistFlowProps>(setTxFlow)
    expect(review.type).toBe(ConfirmAllowlistFlow)
    expect(review.props.cancelled?.configurations).toBe(storedForEdit)
  })

  it('should, when the edit that the cancel stops has left the table, review the cancel without stored rules', async () => {
    const live = liveAllowlist()
    const edit = editInDelay(live)
    mockUsePendingPolicyTransaction.mockReturnValue({ confirmedBy: [], txSummary: safeTxSummaryBuilder().build() })
    const { user, setTxFlow } = renderPolicies({
      policies: [live, mockAllowlistCancel(edit)],
      allowlistApplyRequests: applyRequestOf(edit, [erc20TransferConfiguration(faker.finance.ethereumAddress(), [])]),
    })
    openPanelOf(ROW.cancel)

    await user.click(within(allowlistPanel()).getByRole('button', { name: 'Review transaction' }))

    expect(openedFlow<ConfirmAllowlistFlowProps>(setTxFlow).props.cancelled?.configurations).toBeUndefined()
  })
})

describe('Policies, when a signer of the Safe starts the apply of an allowlist edit', () => {
  const QUEUED_CANCEL_NONCE = 57

  beforeEach(() => connectSignerOf(liveAllowlist()))

  afterEach(() => {
    jest.restoreAllMocks()
  })

  const startApply = async (cancelOf: (edit: AllowlistRow) => Policy[]) => {
    const live = liveAllowlist()
    const edit = editReadyToApply(live)
    const { user, setTxFlow } = renderPolicies({
      policies: [live, edit, ...cancelOf(edit)],
      allowlistApplyRequests: applyRequestOf(edit),
    })
    openPanelOf(ROW.edit)
    await user.click(within(allowlistPanel()).getByRole('button', { name: 'Review transaction' }))

    return openedFlow<ApplyAllowlistFlowData>(setTxFlow)
  }

  it('should, when the cancel of the edit is queued, start the apply at the nonce of the cancel', async () => {
    const apply = await startApply((edit) => [mockAllowlistCancel(edit, { nonce: QUEUED_CANCEL_NONCE })])

    expect(apply.type).toBe(ApplyAllowlistFlow)
    expect(apply.props.nonce).toBe(QUEUED_CANCEL_NONCE)
  })

  it('should, when no cancel of the edit is queued, start the apply without a nonce', async () => {
    const apply = await startApply(() => [])

    expect(apply.type).toBe(ApplyAllowlistFlow)
    expect(apply.props.nonce).toBeUndefined()
  })

  it('should, when the cancel of the edit failed, start the apply without a nonce', async () => {
    const apply = await startApply((edit) => [
      { ...mockAllowlistCancel(edit, { nonce: QUEUED_CANCEL_NONCE }), status: 'failed' as const },
    ])

    expect(apply.type).toBe(ApplyAllowlistFlow)
    expect(apply.props.nonce).toBeUndefined()
  })

  it('should, when the cancel of the edit is executed and not served yet, give the panel an apply without a nonce', () => {
    const details = jest.spyOn(allowlistDetailsModule, 'default')
    const live = liveAllowlist()
    const edit = editReadyToApply(live)
    const executedCancel = {
      ...mockAllowlistCancel(edit, { nonce: QUEUED_CANCEL_NONCE }),
      status: 'activating' as const,
    }
    const { setTxFlow } = renderPolicies({
      policies: [live, edit, executedCancel],
      allowlistApplyRequests: applyRequestOf(edit),
    })
    openPanelOf(ROW.edit)

    act(() => details.mock.lastCall?.[0].onApply?.())

    const apply = openedFlow<ApplyAllowlistFlowData>(setTxFlow)
    expect(apply.type).toBe(ApplyAllowlistFlow)
    expect(apply.props.nonce).toBeUndefined()
  })
})
