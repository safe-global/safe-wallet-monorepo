import { fakerChecksummedAddress, render, screen } from '@/tests/test-utils'
import PartyIdentity from '../PartyIdentity'

describe('PartyIdentity', () => {
  it('shows the full address with its name', () => {
    const address = fakerChecksummedAddress()

    render(<PartyIdentity address={address} name="Treasury" avatar={<span />} copied={false} onCopy={jest.fn()} />)

    expect(screen.getByText('Treasury')).toBeInTheDocument()
    expect(screen.getByText(address)).toBeInTheDocument()
  })

  it('tags the address, such as when it is this Safe', () => {
    render(
      <PartyIdentity
        address={fakerChecksummedAddress()}
        avatar={<span />}
        tag="This Safe"
        copied={false}
        onCopy={jest.fn()}
      />,
    )

    expect(screen.getByText('This Safe')).toBeInTheDocument()
  })
})
