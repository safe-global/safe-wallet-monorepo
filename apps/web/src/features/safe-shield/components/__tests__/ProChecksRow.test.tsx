import { fireEvent, render, screen } from '@/tests/test-utils'
import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { ProChecksRow } from '../ProChecksRow'

jest.mock('@/services/analytics', () => ({
  ...jest.requireActual('@/services/analytics'),
  trackEvent: jest.fn(),
}))

describe('ProChecksRow', () => {
  it('tracks the upgrade prompt and its click only without Pro', () => {
    render(<ProChecksRow hasProFeatures />)
    expect(trackEvent).not.toHaveBeenCalled()

    render(<ProChecksRow hasProFeatures={false} />)
    fireEvent.click(screen.getByTestId('pro-upgrade-link'))
    const prompt = { Feature: 'safe_shield_checks', Location: 'tx_flow_safe_shield' }
    expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED, prompt)
    expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, {
      'Entry Point': 'upgrade_prompt',
      ...prompt,
    })
  })

  it('links to the Workspaces sign-in with a plain Upgrade label when it has no Pro features', () => {
    render(<ProChecksRow hasProFeatures={false} />)

    const link = screen.getByTestId('pro-upgrade-link')
    expect(screen.getByLabelText('Safe Pro')).toBeInTheDocument()
    expect(link).toHaveAttribute('href', '/welcome/spaces')
    expect(link).toHaveTextContent('Upgrade')
    expect(link.querySelector('.lucide-arrow-right')).not.toBeInTheDocument()
  })

  it('only shows the chip with Pro', () => {
    render(<ProChecksRow hasProFeatures />)

    expect(screen.getByLabelText('Safe Pro')).toBeInTheDocument()
    expect(screen.queryByTestId('pro-upgrade-link')).not.toBeInTheDocument()
  })
})
