import { renderWithUserEvent, screen } from '@/tests/test-utils'
import TransactionDataSection from '../TransactionDataSection'
import { baseModel, EXPANDED_SECTIONS } from '../../../storyData'
import type { QueueTxTechnical } from '../../../types'

type ReadyTechnical = Extract<QueueTxTechnical, { state: 'ready' }>

const json = JSON.stringify({ to: '0xef21B4c19a188B18Bc6dF2CEAc786aCa86d41559', nonce: 34 }, null, 2)
const technical = { ...(baseModel.technical as ReadyTechnical), json }

describe('TransactionDataSection', () => {
  it('gives the JSON view a copy control for the whole JSON', async () => {
    const renderCopy = jest.fn((text: string) => <button aria-label="Copy to clipboard" data-text={text} />)
    const { user } = renderWithUserEvent(
      <TransactionDataSection technical={technical} sections={EXPANDED_SECTIONS} renderCopy={renderCopy} />,
    )

    await user.click(screen.getByRole('tab', { name: 'JSON' }))

    expect(screen.getByRole('button', { name: 'Copy to clipboard' })).toHaveAttribute('data-text', json)
    expect(screen.getByText(/"nonce": 34/)).toBeInTheDocument()
  })

  it('shows the JSON without a copy control when none is passed', async () => {
    const { user } = renderWithUserEvent(<TransactionDataSection technical={technical} sections={EXPANDED_SECTIONS} />)

    await user.click(screen.getByRole('tab', { name: 'JSON' }))

    expect(screen.getByText(/"nonce": 34/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copy to clipboard' })).not.toBeInTheDocument()
  })
})
