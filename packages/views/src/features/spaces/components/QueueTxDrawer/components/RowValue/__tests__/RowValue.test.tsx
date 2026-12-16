import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import RowValue, { type RenderParty } from '../RowValue'

describe('RowValue', () => {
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
