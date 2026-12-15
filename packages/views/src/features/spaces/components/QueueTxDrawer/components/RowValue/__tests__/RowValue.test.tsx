import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import type { QueueTxParty } from '../../../types'
import RowValue, { type RenderParty } from '../RowValue'

const renderParty: RenderParty = (party: QueueTxParty) => <span data-testid="party">{party.name ?? party.address}</span>

describe('RowValue', () => {
  it('shows each address of a list through the app, in order', () => {
    const first = fakerChecksummedAddress()
    const second = fakerChecksummedAddress()

    render(
      <RowValue
        value={{ kind: 'parties', parties: [{ address: first }, { address: second, name: 'Alice' }] }}
        renderParty={renderParty}
      />,
    )

    expect(screen.getAllByTestId('party').map((party) => party.textContent)).toEqual([first, 'Alice'])
  })

  it('shows a single address through the app', () => {
    const address = fakerChecksummedAddress()

    render(<RowValue value={{ kind: 'party', party: { address } }} renderParty={renderParty} />)

    expect(screen.getByTestId('party')).toHaveTextContent(address)
  })
})
