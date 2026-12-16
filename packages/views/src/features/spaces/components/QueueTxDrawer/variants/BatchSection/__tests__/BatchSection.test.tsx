import { fakerChecksummedAddress, renderWithUserEvent, screen } from '@/tests/test-utils'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import BatchSection from '../BatchSection'
import { EXPANDED_SECTIONS, renderStoryParty } from '../../../storyData'
import type { BatchAction } from '../../types'

const renderBatch = (items: BatchAction[]) =>
  renderWithUserEvent(
    <BatchSection
      summary={`${items.length} actions`}
      rows={[]}
      actions={{ state: 'ready', items }}
      sections={EXPANDED_SECTIONS}
      renderParty={renderStoryParty}
    />,
  )

describe('BatchSection', () => {
  const token = fakerChecksummedAddress()
  const recipient = fakerChecksummedAddress()
  const transfer: BatchAction = {
    id: '0',
    method: 'transfer',
    to: { address: token, name: 'USD Coin' },
    value: { kind: 'text', text: '0 ETH' },
    parameters: [{ id: 'parameter-0', label: 'to', value: { kind: 'mono', text: recipient } }],
    transfer: { amount: '1.5 USDC', symbol: 'USDC', recipient: { address: recipient, name: 'Alice' } },
  }
  const approve: BatchAction = {
    id: '1',
    method: 'approve',
    to: { address: token, name: 'USD Coin' },
    value: { kind: 'text', text: '0 ETH' },
    parameters: [{ id: 'parameter-0', label: 'spender', value: { kind: 'mono', text: recipient } }],
  }

  it('says what a transfer sends and to whom on its row, without expanding it', () => {
    renderBatch([transfer])

    expect(
      screen.getByRole('button', { name: `1. Send 1.5 USDC to Alice ${shortenAddress(recipient)}` }),
    ).toBeInTheDocument()
  })

  it('names the method and contract of another call on its row', () => {
    renderBatch([approve])

    expect(screen.getByRole('button', { name: '1. approve · USD Coin' })).toBeInTheDocument()
  })

  it('falls back to the short address when the recipient has no name', () => {
    renderBatch([{ ...transfer, transfer: { amount: '1.5 USDC', symbol: 'USDC', recipient: { address: recipient } } }])

    expect(screen.getByRole('button', { name: `1. Send 1.5 USDC to ${shortenAddress(recipient)}` })).toBeInTheDocument()
  })

  it("doesn't repeat the method inside the expanded action", async () => {
    const { user } = renderBatch([approve])

    await user.click(screen.getByRole('button', { name: 'Expand all' }))

    expect(screen.getByText('spender')).toBeInTheDocument()
    expect(screen.queryByText('Method')).not.toBeInTheDocument()
  })
})
