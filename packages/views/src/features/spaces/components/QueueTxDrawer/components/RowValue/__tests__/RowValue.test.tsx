import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import type { QueueTxParty } from '../../../types'
import RowValue, { type RenderParty } from '../RowValue'

describe('RowValue', () => {
  const renderParty: RenderParty = (party: QueueTxParty) => (
    <span data-testid="party">{party.name ?? party.address}</span>
  )

  describe('parties', () => {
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
  })

  describe('progress', () => {
    it('shows a bar filled to the percentage, then the text', () => {
      render(
        <RowValue value={{ kind: 'progress', percent: 25, text: '25% · 2.5 DAI sold' }} renderParty={renderParty} />,
      )

      expect(screen.getByRole('progressbar', { name: '25% · 2.5 DAI sold' })).toHaveAttribute('aria-valuenow', '25')
      expect(screen.getByText('25% · 2.5 DAI sold')).toBeInTheDocument()
    })
  })

  describe('mono', () => {
    it('links the value to the explorer when it has an href', () => {
      render(
        <RowValue
          value={{ kind: 'mono', text: 'abcd1234', href: 'https://explorer.example/abcd1234' }}
          renderParty={renderParty}
        />,
      )

      expect(screen.getByText('abcd1234')).toBeInTheDocument()
      expect(screen.getByLabelText('View on explorer')).toHaveAttribute('href', 'https://explorer.example/abcd1234')
    })

    it('shows the value alone without an href', () => {
      render(<RowValue value={{ kind: 'mono', text: 'abcd1234' }} renderParty={renderParty} />)

      expect(screen.queryByLabelText('View on explorer')).not.toBeInTheDocument()
    })
  })

  describe('party', () => {
    it('shows a single address through the app', () => {
      const address = fakerChecksummedAddress()

      render(<RowValue value={{ kind: 'party', party: { address } }} renderParty={renderParty} />)

      expect(screen.getByTestId('party')).toHaveTextContent(address)
    })
  })

  describe('code', () => {
    it('shows the contract a method is called on through the app party', () => {
      const target = { address: fakerChecksummedAddress(), name: 'Safe: MultiSendCallOnly 1.4.1' }
      const renderParty = jest.fn<ReturnType<RenderParty>, Parameters<RenderParty>>((party) => (
        <span>party {party.address}</span>
      ))

      render(<RowValue value={{ kind: 'code', method: 'multiSend', target }} renderParty={renderParty} />)

      expect(screen.getByText('multiSend')).toBeInTheDocument()
      expect(screen.getByText(/on$/)).toBeInTheDocument()
      expect(screen.getByText(`party ${target.address}`)).toBeInTheDocument()
      expect(renderParty).toHaveBeenCalledWith(target)
    })

    it('shows the method alone when there is no target', () => {
      const renderParty = jest.fn()

      render(<RowValue value={{ kind: 'code', method: 'setApprovalForAll' }} renderParty={renderParty} />)

      expect(screen.getByText('setApprovalForAll')).toBeInTheDocument()
      expect(screen.queryByText(/on$/)).not.toBeInTheDocument()
      expect(renderParty).not.toHaveBeenCalled()
    })
  })
})
