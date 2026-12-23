import { fireEvent, render, screen, waitFor } from '@/tests/test-utils'
import NotificationCenter from './index'

it('opens notifications in a bordered panel without extra spacing', async () => {
  render(<NotificationCenter />)

  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }))

  expect(screen.getByRole('dialog')).toHaveClass('border', 'rounded-3xl', 'gap-0', 'p-0')
  await waitFor(() => expect(screen.getByTestId('notifications-title')).toBeVisible())
})
