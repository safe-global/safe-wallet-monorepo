import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import SwapOrderSection from './SwapOrderSection'
import { EXPANDED_SECTIONS, renderStoryParty } from '../../storyData'
import type { BatchActions, SwapOrderStatus } from '../types'

const renderSection = (status: SwapOrderStatus, actions?: BatchActions) =>
  render(
    <SwapOrderSection
      status={status}
      rows={[]}
      actions={actions}
      sections={EXPANDED_SECTIONS}
      renderParty={renderStoryParty}
    />,
  )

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

  it("lists the order's actions when it is a batch", () => {
    renderSection(
      { label: 'Execution needed' },
      {
        state: 'ready',
        items: [
          {
            id: '0',
            method: 'approve',
            call: 'approve',
            to: { address: fakerChecksummedAddress(), name: 'Safe Token' },
            parameters: [],
            approval: {
              amount: '10 SAFE',
              spender: { address: fakerChecksummedAddress(), name: 'CoW' },
            },
          },
        ],
      },
    )

    expect(screen.getByText('All actions')).toBeVisible()
    expect(screen.getByRole('button', { name: /1\. Approve 10 SAFE for CoW/ })).toBeInTheDocument()
  })

  it('shows no actions for an order that is a single call', () => {
    renderSection({ label: 'Open' })

    expect(screen.queryByText('All actions')).not.toBeInTheDocument()
  })
})
