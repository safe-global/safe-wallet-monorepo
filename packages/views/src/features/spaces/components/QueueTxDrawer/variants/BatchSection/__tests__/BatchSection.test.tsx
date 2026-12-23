import { fakerChecksummedAddress, render, renderWithUserEvent, screen } from '@/tests/test-utils'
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
    call: 'transfer',
    to: { address: token, name: 'USD Coin' },
    value: { kind: 'text', text: '0 ETH' },
    parameters: [{ id: 'parameter-0', label: 'to', value: { kind: 'mono', text: recipient } }],
    transfer: { amount: '1.5 USDC', symbol: 'USDC', recipient: { address: recipient, name: 'Alice' } },
  }
  const approve: BatchAction = {
    id: '1',
    method: 'approve',
    call: 'approve',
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

  it('names the method and the contract it is called on in the row of another call', () => {
    renderBatch([approve])

    expect(screen.getByRole('button', { name: '1. approve on USD Coin' })).toBeInTheDocument()
  })

  it('says how much an approval lets its spender move, and to whom, on its row', () => {
    renderBatch([
      { ...approve, approval: { amount: '10 SAFE', spender: { address: recipient, name: 'CoW Protocol' } } },
    ])

    expect(
      screen.getByRole('button', { name: `1. Approve 10 SAFE for CoW Protocol ${shortenAddress(recipient)}` }),
    ).toBeInTheDocument()
  })

  it("shows a parameter's type after its name", async () => {
    const { user } = renderBatch([{ ...approve, parameters: [{ ...approve.parameters[0], hint: 'address' }] }])

    await user.click(screen.getByRole('button', { name: '1. approve on USD Coin' }))

    expect(screen.getByText('address').closest('dt')).toHaveTextContent('spender address')
  })

  it("shows a row's hint after its label", () => {
    render(
      <BatchSection
        summary="1 action"
        rows={[{ label: 'spender', hint: 'address', value: { kind: 'mono', text: recipient } }]}
        actions={{ state: 'ready', items: [] }}
        sections={EXPANDED_SECTIONS}
        renderParty={renderStoryParty}
      />,
    )

    expect(screen.getByText('address').parentElement).toHaveTextContent('spender address')
  })

  it('names the section after a swap or bridge that is a batch', () => {
    render(
      <BatchSection
        title="Bridge"
        summary="2 actions"
        rows={[]}
        actions={{ state: 'ready', items: [approve] }}
        sections={EXPANDED_SECTIONS}
        renderParty={renderStoryParty}
      />,
    )

    expect(screen.getByText('Bridge')).toBeInTheDocument()
    expect(screen.queryByText('Batch')).not.toBeInTheDocument()
  })

  it('shows only its rows when a swap has no actions', () => {
    render(
      <BatchSection
        title="Swap"
        summary=""
        rows={[{ label: 'Fees', value: { kind: 'text', text: '0.025 DAI' } }]}
        sections={EXPANDED_SECTIONS}
        renderParty={renderStoryParty}
      />,
    )

    expect(screen.getByText('0.025 DAI')).toBeInTheDocument()
    expect(screen.queryByText('All actions')).not.toBeInTheDocument()
    expect(screen.queryByText(/couldn.t be decoded/)).not.toBeInTheDocument()
  })

  it('keeps the dot between the label and the address of a call without a decoded method', () => {
    renderBatch([{ ...approve, method: 'Unknown method', call: undefined }])

    expect(screen.getByRole('button', { name: '1. Unknown method · USD Coin' })).toBeInTheDocument()
  })

  it('shows the token placeholder for a transfer of a token without a logo', () => {
    renderBatch([transfer])

    expect(screen.getByTestId('token-logo-placeholder')).toBeInTheDocument()
  })

  it('falls back to the short address when the recipient has no name', () => {
    renderBatch([{ ...transfer, transfer: { amount: '1.5 USDC', symbol: 'USDC', recipient: { address: recipient } } }])

    expect(screen.getByRole('button', { name: `1. Send 1.5 USDC to ${shortenAddress(recipient)}` })).toBeInTheDocument()
  })

  it('shows the method of an expanded call and the contract it is called on, without a To row', async () => {
    const { user } = renderBatch([approve])

    await user.click(screen.getByRole('button', { name: 'Expand all' }))

    expect(screen.getByText('Call')).toBeInTheDocument()
    expect(screen.getByText('approve')).toBeInTheDocument()
    expect(screen.getByText(/on$/)).toBeInTheDocument()
    expect(screen.getByText('USD Coin')).toBeInTheDocument()
    expect(screen.getByText(token)).toBeInTheDocument()
    expect(screen.queryByText('To')).not.toBeInTheDocument()
  })

  it('shows the recipient of an expanded native transfer under To', async () => {
    const { user } = renderBatch([
      {
        id: '2',
        method: 'Native transfer',
        to: { address: recipient },
        value: { kind: 'text', text: '1 ETH' },
        parameters: [],
      },
    ])

    await user.click(screen.getByRole('button', { name: 'Expand all' }))

    expect(screen.getByText('To')).toBeInTheDocument()
    expect(screen.queryByText('Call')).not.toBeInTheDocument()
  })
})
