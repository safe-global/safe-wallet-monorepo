import { connectedWalletBuilder } from '@/tests/builders/wallet'
import { render, screen } from '@/tests/test-utils'
import WalletPopover from './index'

it('keeps the wallet panel rounded with the default padding', () => {
  const wallet = connectedWalletBuilder().build()

  render(<WalletPopover wallet={wallet} open anchorEl={document.createElement('button')} onClose={jest.fn()} />)

  expect(screen.getByRole('dialog')).toHaveClass('rounded-3xl', 'p-4')
})
