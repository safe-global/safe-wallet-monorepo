import { fakerChecksummedAddress, renderWithUserEvent, screen } from '@/tests/test-utils'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import BatchSection from '../BatchSection'
import { EXPANDED_SECTIONS, POLICY_CONFIGURATIONS, renderStoryParty } from '../../../storyData'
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

  it('lists the configurations of a policy guard call in its own row', async () => {
    const { user } = renderBatch([
      approve,
      { ...approve, id: '2', method: 'applyConfiguration', policyConfigurations: POLICY_CONFIGURATIONS },
    ])

    await user.click(screen.getByRole('button', { name: 'Expand all' }))

    expect(screen.getAllByTestId('policy-configurations-review')).toHaveLength(1)
    expect(screen.getByText('Payroll')).toBeVisible()
  })
})
