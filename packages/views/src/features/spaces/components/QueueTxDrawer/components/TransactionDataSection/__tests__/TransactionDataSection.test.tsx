import { fakerChecksummedAddress, renderWithUserEvent, screen } from '@/tests/test-utils'
import TransactionDataSection from '../TransactionDataSection'
import { EXPANDED_SECTIONS, readyTechnical, renderStoryParty } from '../../../storyData'

const json = JSON.stringify({ to: fakerChecksummedAddress(), nonce: 34 }, null, 2)
const technical = { ...readyTechnical, json }

describe('TransactionDataSection', () => {
  it('gives the JSON view a copy control for the whole JSON', async () => {
    const renderCopy = jest.fn((text: string) => <button aria-label="Copy to clipboard" data-text={text} />)
    const { user } = renderWithUserEvent(
      <TransactionDataSection
        technical={technical}
        sections={EXPANDED_SECTIONS}
        renderParty={renderStoryParty}
        renderCopy={renderCopy}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'JSON' }))

    expect(screen.getByRole('button', { name: 'Copy to clipboard' })).toHaveAttribute('data-text', json)
    expect(screen.getByText(/"nonce": 34/)).toBeInTheDocument()
  })

  it('shows the JSON without a copy control when none is passed', async () => {
    const { user } = renderWithUserEvent(
      <TransactionDataSection technical={technical} sections={EXPANDED_SECTIONS} renderParty={renderStoryParty} />,
    )

    await user.click(screen.getByRole('tab', { name: 'JSON' }))

    expect(screen.getByText(/"nonce": 34/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copy to clipboard' })).not.toBeInTheDocument()
  })
})
