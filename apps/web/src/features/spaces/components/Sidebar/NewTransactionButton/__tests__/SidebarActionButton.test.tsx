import { render, screen, fireEvent } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { TxModalContext, type TxModalContextType } from '@/components/tx-flow'
import { mockSafeInfo } from '@/tests/mocks/hooks'
import { mockRole, type TestRole } from '@/tests/mocks/roles'
import { SidebarActionButton } from '../SidebarActionButton'

const mockSetTxFlow = vi.fn()
const mockTrackEvent = vi.fn()
const mockUseIsCounterfactualSafe = vi.fn()

vi.mock('@/features/counterfactual/public/hooks/useIsCounterfactualSafe', () => ({
  default: () => mockUseIsCounterfactualSafe(),
}))
vi.mock('@/features/counterfactual/public/components/ActivateAccountButton', () => ({
  default: () => <button>Activate account</button>,
}))

vi.mock('@/services/analytics', () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}))
vi.mock('@/services/analytics/events/overview', async () => ({
  ...(await vi.importActual('@/services/analytics/events/overview')),
  OVERVIEW_EVENTS: { NEW_TRANSACTION: { action: 'New transaction' } },
}))
vi.mock('@/services/analytics/mixpanel-events', async () => ({
  ...(await vi.importActual('@/services/analytics/mixpanel-events')),
  MixpanelEventParams: { SIDEBAR_ELEMENT: 'sidebarElement' },
}))

vi.mock('@/hooks/wallets/useWallet')
vi.mock('@/hooks/useIsSafeOwner')
vi.mock('@/hooks/useIsWrongChain')
vi.mock('@/hooks/useProposers')
vi.mock('@/hooks/useIsNestedSafeOwner')
vi.mock('@/hooks/coreSDK/safeCoreSDK')
vi.mock('@/hooks/useSafeInfo')

vi.mock('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary', async () => ({
  ...(await vi.importActual('@/features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary')),
  default: vi.fn(),
}))

vi.mock('@/components/tx-flow/flows/NewTxFlow', () => ({
  NewTxFlow: () => <div>NewTxFlow</div>,
}))

vi.mock('@safe-global/views/components/ui/button', () => ({
  Button: ({
    children,
    onClick,
    disabled,
    'data-testid': dataTestId,
  }: {
    children: ReactNode
    onClick?: () => void
    disabled?: boolean
    'data-testid'?: string
  }) => (
    <button data-testid={dataTestId} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}))

const renderWithContext = (ui: ReactElement) =>
  render(
    <TxModalContext.Provider
      value={{ txFlow: undefined, setTxFlow: mockSetTxFlow, setFullWidth: vi.fn() } as TxModalContextType}
    >
      {ui}
    </TxModalContext.Provider>,
  )

describe('SidebarActionButton', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRole('owner')
    mockSafeInfo({ deployed: true })
    mockUseIsCounterfactualSafe.mockReturnValue(false)
  })

  it('renders the New transaction button', () => {
    renderWithContext(<SidebarActionButton />)
    expect(screen.getByTestId('new-tx-btn')).toBeInTheDocument()
    expect(screen.getByText('New transaction')).toBeInTheDocument()
  })

  it('opens the tx flow and tracks the event on click', () => {
    renderWithContext(<SidebarActionButton />)
    fireEvent.click(screen.getByTestId('new-tx-btn'))

    expect(mockSetTxFlow).toHaveBeenCalledTimes(1)
    expect(mockTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({ label: 'sidebar' }),
      expect.objectContaining({ sidebarElement: 'New Transaction' }),
    )
  })

  it.each<TestRole>(['owner', 'proposer', 'spendingLimitBeneficiary'])('enables the button for a %s', (role) => {
    mockRole(role)

    renderWithContext(<SidebarActionButton />)

    expect(screen.getByTestId('new-tx-btn')).toBeEnabled()
  })

  it.each<TestRole>(['nonOwner', 'disconnected'])('disables the button for a %s', (role) => {
    mockRole(role)

    renderWithContext(<SidebarActionButton />)

    expect(screen.getByTestId('new-tx-btn')).toBeDisabled()
  })

  it('renders ActivateAccountButton when Safe is counterfactual', () => {
    mockUseIsCounterfactualSafe.mockReturnValue(true)
    renderWithContext(<SidebarActionButton />)

    expect(screen.getByText('Activate account')).toBeInTheDocument()
    expect(screen.queryByTestId('new-tx-btn')).not.toBeInTheDocument()
  })
})
