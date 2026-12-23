import type { ReactNode } from 'react'
import { fireEvent, render, screen, waitFor } from '@/tests/test-utils'
import History from '@/pages/transactions/history'

jest.mock(
  '@/components/transactions/TxHeader',
  () =>
    function TxHeader({ children }: { children: ReactNode }) {
      return <>{children}</>
    },
)
jest.mock('@/components/transactions/TrustedToggle', () => () => null)
jest.mock('@/components/common/PaginatedTxns', () => () => null)
jest.mock(
  '@/components/transactions/TxFilterForm',
  () =>
    function TxFilterForm() {
      return <input aria-label="Recipient" />
    },
)

it('opens the history filter in a card without an extra ring or padding', async () => {
  render(<History />)

  fireEvent.click(screen.getByRole('button', { name: 'Filter' }))

  expect(screen.getByRole('dialog')).toHaveClass('bg-card', 'border', 'shadow-md', 'ring-0', 'p-0')
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Recipient' })).toBeVisible())
})
