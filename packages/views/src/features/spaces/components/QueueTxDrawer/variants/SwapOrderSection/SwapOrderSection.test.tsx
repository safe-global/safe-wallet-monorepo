import { render, screen } from '@/tests/test-utils'
import SwapOrderSection from './SwapOrderSection'
import { EXPANDED_SECTIONS, renderStoryParty } from '../../storyData'
import type { SwapOrderStatus } from '../types'

const renderSection = (status: SwapOrderStatus) =>
  render(<SwapOrderSection status={status} rows={[]} sections={EXPANDED_SECTIONS} renderParty={renderStoryParty} />)

describe('SwapOrderSection', () => {
  it.each(['Open', 'Filled', 'Partially filled', 'Cancelled'])('shows the %s status in its title row', (label) => {
    renderSection({ label })

    expect(screen.getByText(label)).toBeVisible()
    expect(screen.getByText(label)).not.toHaveClass('text-warning-strong')
  })

  it('shows an expired order in the warning tone', () => {
    renderSection({ label: 'Expired', tone: 'warning' })

    expect(screen.getByText('Expired')).toHaveClass('text-warning-strong')
  })
})
