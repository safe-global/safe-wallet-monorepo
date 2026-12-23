import type React from 'react'
import { faker } from '@faker-js/faker'
import { getAddress } from 'ethers'
import { fireEvent, render } from '@/src/tests/test-utils'
import { ExternalRecipientSheet } from './ExternalRecipientSheet'

jest.mock('@/src/components/Dropdown/sheetComponents', () => ({
  BackdropComponent: () => null,
  BackgroundComponent: () => null,
}))

const renderSheet = (props: Partial<React.ComponentProps<typeof ExternalRecipientSheet>> = {}) =>
  render(
    <ExternalRecipientSheet
      address={faker.finance.ethereumAddress()}
      chainName="Gnosis Chain"
      onConfirm={jest.fn()}
      onDismiss={jest.fn()}
      {...props}
    />,
  )

describe('ExternalRecipientSheet', () => {
  it('shows the full checksummed address, not a shortened one', () => {
    const lowercaseAddress = faker.finance.ethereumAddress().toLowerCase()

    const { getByTestId } = renderSheet({ address: lowercaseAddress })

    expect(getByTestId('external-recipient-address')).toHaveTextContent(getAddress(lowercaseAddress))
  })

  it('labels the full address for screen readers character by character', () => {
    const address = getAddress(faker.finance.ethereumAddress())

    const { getByTestId } = renderSheet({ address })

    expect(getByTestId('external-recipient-address').props.accessibilityLabel).toBe(
      `Recipient address ${address.split('').join(' ')}`,
    )
  })

  it('shows the network the transfer will be made on', () => {
    const { getByTestId, getByLabelText } = renderSheet({ chainName: 'Gnosis Chain' })

    expect(getByTestId('external-recipient-network')).toHaveTextContent('Gnosis Chain')
    expect(getByLabelText('Network Gnosis Chain')).toBeTruthy()
  })

  it('does not confirm when the user goes back', () => {
    const onConfirm = jest.fn()
    const { getByTestId } = renderSheet({ onConfirm })

    fireEvent.press(getByTestId('external-recipient-back'))
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('reports the confirmation when the user presses confirm', () => {
    const onConfirm = jest.fn()
    const { getByTestId } = renderSheet({ onConfirm })

    fireEvent.press(getByTestId('external-recipient-confirm'))

    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('shows no name when none is given', () => {
    const { queryByTestId } = renderSheet()

    expect(queryByTestId('external-recipient-name')).toBeNull()
  })
})
