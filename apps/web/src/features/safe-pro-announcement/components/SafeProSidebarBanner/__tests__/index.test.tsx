import { fireEvent, render, screen } from '@/tests/test-utils'
import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { SAFE_PRO_ANNOUNCEMENT_URL } from '@/config/constants'
import SafeProSidebarBanner from '../../../public/components/SafeProSidebarBanner'

vi.mock('@/services/analytics', async () => ({
  ...(await vi.importActual('@/services/analytics')),
  trackEvent: vi.fn(),
}))

describe('SafeProSidebarBanner', () => {
  it('tracks viewed once it is actually shown, not while it only holds its slot', () => {
    const { rerender } = render(<SafeProSidebarBanner isShown={false} />)
    expect(trackEvent).not.toHaveBeenCalled()
    rerender(<SafeProSidebarBanner isShown />)
    expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.SAFE_PRO_BANNER_VIEWED, { Location: 'sidebar' })
  })

  it('renders the headline and the supporting line', () => {
    render(<SafeProSidebarBanner />)

    expect(screen.getByText('Your Workspace moves to Safe Pro on Oct 6, 2026')).toBeInTheDocument()
    expect(screen.getByText('Your Safe accounts remain available outside the Workspace.')).toBeInTheDocument()
  })

  it('points the Learn more CTA at the announcement in a safe new tab', () => {
    render(<SafeProSidebarBanner />)

    const cta = screen.getByRole('link', { name: 'Learn more' })
    expect(cta).toHaveAttribute('href', SAFE_PRO_ANNOUNCEMENT_URL)
    expect(cta).toHaveAttribute('target', '_blank')
    expect(cta).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })

  it('has no close button unless it can be dismissed', () => {
    render(<SafeProSidebarBanner />)

    expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument()
  })

  it('calls onDismiss from the close button', () => {
    const onDismiss = vi.fn()
    render(<SafeProSidebarBanner onDismiss={onDismiss} />)

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))

    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
