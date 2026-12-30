import { faker } from '@faker-js/faker'
import { fireEvent, render, screen } from '@/tests/test-utils'
import { openProTag } from '@/tests/proTag'
import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import type { FeePayerFooter, FeePayerView } from '@safe-global/views/features/fee-payment/types'
import type { GasPayerSelection } from '../../public/hooks/useGasPayerSelection'
import GasPayerSelector from '.'

vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

vi.mock('@/hooks/useCurrency', () => ({ default: () => 'usd' }))

const mockTrackPlanSelectionStarted = vi.fn()
vi.mock('@/features/spaces/public/services/planSelection', async () => ({
  ...(await vi.importActual('@/features/spaces/public/services/planSelection')),
  trackPlanSelectionStarted: (props: unknown) => mockTrackPlanSelectionStarted(props),
}))

const selectionWith = (footer: FeePayerFooter): GasPayerSelection => {
  const token = faker.finance.ethereumAddress()
  const view: FeePayerView = {
    payer: { kind: 'choice', value: 'WALLET', options: ['PAY_FROM_SAFE', 'WALLET'] },
    gasToken: { tokens: [{ address: token, symbol: 'ETH', logoUri: '' }], selected: token, locked: true },
    executionFee: {},
    gasFee: {},
    sponsored: false,
    sponsorKind: 'plan',
    footer,
  }
  return {
    view,
    choice: 'WALLET',
    setChoice: vi.fn(),
    isLocked: false,
    isPayFromSafe: false,
    isQuoteLoading: false,
    hasQuoteError: false,
    safeCannotCoverFee: false,
    planState: 'FREE',
    fees: {
      canCoverFees: true,
      executionFee: { label: 'Execution fee', isFree: true },
      gasFee: { label: 'Network fee', isFree: false },
    },
  }
}

const PROMPT = { Feature: 'sponsored_tx', Location: 'tx_flow_gas' }

describe('GasPayerSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('titles the upsell PRO tag card with sponsored transactions and opens the Workspaces sign-in in a new tab', async () => {
    render(<GasPayerSelector selection={selectionWith({ kind: 'upsell' })} />)

    const tryForFree = await openProTag()

    expect(screen.getByText('Get sponsored transactions every month')).toBeInTheDocument()
    expect(tryForFree).toHaveAttribute('href', '/welcome/spaces')
    expect(tryForFree).toHaveAttribute('target', '_blank')
  })

  it('tracks the upsell as viewed once', () => {
    const { rerender } = render(<GasPayerSelector selection={selectionWith({ kind: 'upsell' })} />)
    rerender(<GasPayerSelector selection={selectionWith({ kind: 'upsell' })} />)

    expect(trackEvent).toHaveBeenCalledTimes(1)
    expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, PROMPT)
  })

  it('tracks the start of plan selection from "Try for free"', async () => {
    render(<GasPayerSelector selection={selectionWith({ kind: 'upsell' })} />)

    fireEvent.click(await openProTag())

    expect(mockTrackPlanSelectionStarted).toHaveBeenCalledWith({ 'Entry Point': 'upgrade_prompt', ...PROMPT })
  })

  it('counts the free daily sponsored transactions without an upgrade button, as the confirm screen only tags Pro', () => {
    render(
      <GasPayerSelector
        selection={selectionWith({ kind: 'counter', left: 3, quota: 5, resetsAt: null, isSubscription: false })}
      />,
    )

    expect(screen.getByTestId('sponsored-txs-left')).toHaveTextContent('3 sponsored transactions left today')
    expect(screen.queryByTestId('sponsored-txs-upgrade')).not.toBeInTheDocument()
    expect(trackEvent).not.toHaveBeenCalled()
  })

  it('shows no PRO tag without the upsell', () => {
    render(<GasPayerSelector selection={selectionWith({ kind: 'trial' })} />)

    expect(screen.queryByTestId('pro-tag')).not.toBeInTheDocument()
  })
})
