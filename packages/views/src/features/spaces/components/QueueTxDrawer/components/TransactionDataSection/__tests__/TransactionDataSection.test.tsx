import { fakerChecksummedAddress, renderWithUserEvent, screen } from '@/tests/test-utils'
import TransactionDataSection from '../TransactionDataSection'
import { EXPANDED_SECTIONS, readyTechnical } from '../../../storyData'

const json = JSON.stringify({ to: fakerChecksummedAddress(), nonce: 34 }, null, 2)
const technical = { ...readyTechnical, json }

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

  it('gives each hash a copy control that copies the full hash', async () => {
    const longHash = `0x${'ab'.repeat(80)}`
    const hashes = [...readyTechnical.hashes, { label: 'Long hash', value: longHash, mono: true }]
    const renderCopy = jest.fn((text: string) => <button aria-label="Copy to clipboard" data-text={text} />)
    const { user } = renderWithUserEvent(
      <TransactionDataSection
        technical={{ ...technical, hashes }}
        sections={EXPANDED_SECTIONS}
        renderCopy={renderCopy}
      />,
    )

    await user.click(screen.getByRole('tab', { name: 'Hashes' }))

    const copies = screen.getAllByRole('button', { name: 'Copy to clipboard' })
    expect(copies.map((button) => button.getAttribute('data-text'))).toEqual(hashes.map(({ value }) => value))
    expect(screen.getByText(/…$/)).toBeInTheDocument()
  })

  it('leaves the Data view without copy controls', () => {
    const renderCopy = jest.fn((text: string) => <button aria-label="Copy to clipboard" data-text={text} />)
    renderWithUserEvent(
      <TransactionDataSection technical={technical} sections={EXPANDED_SECTIONS} renderCopy={renderCopy} />,
    )

    expect(screen.getByRole('tab', { name: 'Data' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('button', { name: 'Copy to clipboard' })).not.toBeInTheDocument()
  })

  it('shows the hashes without copy controls when none is passed', async () => {
    const { user } = renderWithUserEvent(<TransactionDataSection technical={technical} sections={EXPANDED_SECTIONS} />)

    await user.click(screen.getByRole('tab', { name: 'Hashes' }))

    expect(screen.getByText(readyTechnical.hashes[0].value)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copy to clipboard' })).not.toBeInTheDocument()
  })
})
