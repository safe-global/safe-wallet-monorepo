import { render, screen, waitFor } from '@/tests/test-utils'
import HelpMenu from './index'

it('keeps the help actions in a compact menu', async () => {
  render(<HelpMenu anchorEl={document.body} onClose={jest.fn()} />)

  expect(screen.getByRole('dialog')).toHaveClass('gap-1', 'p-1')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Help center' })).toBeVisible())
})
