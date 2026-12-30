import { fireEvent, render, renderWithUserEvent, screen } from '@/tests/test-utils'
import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import SponsoredTxsCounter, { formatResetsAt } from '../index'

vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

describe('SponsoredTxsCounter', () => {
  it('tracks the upgrade prompt and its click only without Pro', () => {
    render(<SponsoredTxsCounter left={30} quota={50} resetsAt={null} isSubscription isPro />)
    expect(trackEvent).not.toHaveBeenCalled()

    render(<SponsoredTxsCounter left={3} quota={5} resetsAt={null} isSubscription={false} isPro={false} />)
    fireEvent.click(screen.getByTestId('sponsored-txs-upgrade'))
    const prompt = { Feature: 'sponsored_tx', Location: 'tx_flow_gas' }
    expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, prompt)
    expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, {
      'Entry Point': 'upgrade_prompt',
      ...prompt,
    })
  })

  it('formats the reset moment in UTC and tolerates missing or broken dates', () => {
    expect(formatResetsAt('2026-11-01T00:00:00.000Z')).toBe('Nov 1, 00:00 UTC')
    expect(formatResetsAt('2026-10-17T15:52:37.000Z')).toBe('Oct 17, 15:52 UTC')
    expect(formatResetsAt(null)).toBeNull()
    expect(formatResetsAt('nope')).toBeNull()
  })

  it('counts the plan allowance with the PRO chip on a Safe Pro Safe', () => {
    render(<SponsoredTxsCounter left={30} quota={50} resetsAt="2026-11-01T00:00:00.000Z" isSubscription isPro />)

    expect(screen.getByTestId('sponsored-txs-counter')).toHaveTextContent(
      '30 sponsored transactions left this month· Resets Nov 1, 00:00 UTC',
    )
    expect(screen.getByRole('img', { name: 'Safe Pro' })).toBeInTheDocument()
    expect(screen.queryByTestId('sponsored-txs-upgrade')).not.toBeInTheDocument()
  })

  it('shows the free daily allowance with its per-day limit in a tooltip otherwise', async () => {
    const { user } = renderWithUserEvent(
      <SponsoredTxsCounter left={3} quota={5} resetsAt={null} isSubscription={false} isPro={false} />,
    )

    expect(screen.getByTestId('sponsored-txs-left')).toHaveTextContent('3 sponsored transactions left today')
    expect(screen.queryByText(/Resets/)).not.toBeInTheDocument()

    await user.hover(screen.getByTestId('sponsored-txs-info'))
    expect(
      await screen.findByText('5 sponsored transactions per day', { selector: '[data-slot="tooltip-content"]' }),
    ).toBeInTheDocument()
  })

  it('says "transaction" when one is left', () => {
    render(<SponsoredTxsCounter left={1} quota={5} resetsAt={null} isSubscription={false} isPro={false} />)

    expect(screen.getByTestId('sponsored-txs-left')).toHaveTextContent('1 sponsored transaction left today')
  })

  it('counts the plan allowance even when its quota is unknown', () => {
    render(<SponsoredTxsCounter left={30} quota={null} resetsAt={null} isSubscription isPro />)

    expect(screen.getByTestId('sponsored-txs-counter')).toHaveTextContent('30 sponsored transactions left this month')
  })

  it('keeps the daily copy with the PRO chip on a Safe Pro Safe sponsored by the free daily limit', () => {
    render(<SponsoredTxsCounter left={3} quota={5} resetsAt={null} isSubscription={false} isPro />)

    expect(screen.getByTestId('sponsored-txs-left')).toHaveTextContent('3 sponsored transactions left today')
    expect(screen.queryByText(/left this month/)).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Safe Pro' })).toBeInTheDocument()
    expect(screen.queryByTestId('sponsored-txs-upgrade')).not.toBeInTheDocument()
  })

  it('keeps the upgrade nudge and drops the tooltip when the free daily limit is unknown', () => {
    render(<SponsoredTxsCounter left={0} quota={null} resetsAt={null} isSubscription={false} isPro={false} />)

    expect(screen.getByTestId('sponsored-txs-left')).toHaveTextContent('0 sponsored transactions left today')
    expect(screen.queryByTestId('sponsored-txs-info')).not.toBeInTheDocument()
    expect(screen.getByTestId('sponsored-txs-upgrade')).toHaveAttribute('href', '/welcome/spaces')
    expect(screen.getByTestId('sponsored-txs-upgrade')).toHaveTextContent('Upgrade to')
  })

  it('shows neither the PRO chip nor the upgrade nudge, and tracks no upgrade prompt, while the plan is unknown', () => {
    vi.mocked(trackEvent).mockClear()
    render(<SponsoredTxsCounter left={3} quota={5} resetsAt={null} isSubscription={false} isPro={null} />)

    expect(trackEvent).not.toHaveBeenCalled()

    expect(screen.getByTestId('sponsored-txs-left')).toHaveTextContent('3 sponsored transactions left today')
    expect(screen.queryByRole('img', { name: 'Safe Pro' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('sponsored-txs-upgrade')).not.toBeInTheDocument()
  })

  it('reads an uncapped plan as unlimited', () => {
    render(<SponsoredTxsCounter left={null} quota={null} resetsAt={null} isSubscription isPro />)

    expect(screen.getByText('Unlimited sponsored transactions')).toBeInTheDocument()
  })
})
