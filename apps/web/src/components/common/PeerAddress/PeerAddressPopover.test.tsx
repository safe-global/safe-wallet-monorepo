import { fireEvent, render, screen, waitFor } from '@/tests/test-utils'
import PeerAddressPopover from './PeerAddressPopover'

it('opens an interactive address tooltip with contrasting link text', async () => {
  render(
    <PeerAddressPopover trigger="Address">
      <a href="#details">Details</a>
    </PeerAddressPopover>,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Address' }))

  expect(screen.getByRole('dialog')).toHaveClass('bg-foreground', 'text-background', '[&_a]:text-background')
  await waitFor(() => expect(screen.getByRole('link', { name: 'Details' })).toBeVisible())
})
