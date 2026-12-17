import React from 'react'
import { faker } from '@faker-js/faker'
import { getAddress } from 'ethers'
import { fireEvent, render } from '@/src/tests/test-utils'
import type { TestStoreState } from '@/src/tests/test-utils'
import { SelectRecipientContainer } from './SelectRecipient.container'

jest.mock('@/src/components/Dropdown/sheetComponents', () => ({
  BackdropComponent: () => null,
  BackgroundComponent: () => null,
}))

const GNOSIS_CHAIN = { chainId: '100', shortName: 'gno', chainName: 'Gnosis Chain', chainLogoUri: null }

const mockPush = jest.fn()
const mockParams: { scannedAddress?: string; scanNonce?: string } = {}
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useLocalSearchParams: () => mockParams,
}))

jest.mock('@/src/store/chains', () => ({
  ...jest.requireActual('@/src/store/chains'),
  selectActiveChain: () => GNOSIS_CHAIN,
  selectChainById: () => GNOSIS_CHAIN,
}))

const randomAddress = () => getAddress(faker.finance.ethereumAddress()) as `0x${string}`

const storeWith = (contacts: TestStoreState['addressBook'] = { contacts: {}, selectedContact: null }) => ({
  activeSafe: { address: randomAddress(), chainId: GNOSIS_CHAIN.chainId },
  addressBook: contacts,
})

const renderWithLink = (scannedAddress: string, initialStore: TestStoreState = storeWith()) => {
  mockParams.scannedAddress = scannedAddress
  mockParams.scanNonce = '1'
  return render(<SelectRecipientContainer />, { initialStore })
}

describe('SelectRecipientContainer', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    delete mockParams.scannedAddress
    delete mockParams.scanNonce
  })

  it('asks to confirm the full address and network of a linked recipient before continuing', () => {
    const address = randomAddress()
    const { getByTestId } = renderWithLink(address)

    fireEvent.press(getByTestId('continue-button'))

    expect(getByTestId('external-recipient-address')).toHaveTextContent(address)
    expect(getByTestId('external-recipient-network')).toHaveTextContent('Gnosis Chain')
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('continues to the token step with the linked address once the user confirms it', () => {
    const address = randomAddress()
    const { getByTestId } = renderWithLink(address)

    fireEvent.press(getByTestId('continue-button'))
    fireEvent.press(getByTestId('external-recipient-confirm'))

    expect(mockPush).toHaveBeenCalledWith({ pathname: '/(send)/token', params: { recipientAddress: address } })
  })

  it('does not continue when the user goes back from the confirmation', () => {
    const { getByTestId } = renderWithLink(randomAddress())

    fireEvent.press(getByTestId('continue-button'))
    fireEvent.press(getByTestId('external-recipient-back'))

    expect(mockPush).not.toHaveBeenCalled()
  })

  it('rejects a linked address for another network without prefilling it', () => {
    const address = randomAddress()
    const { getByTestId, getByText, queryByText } = renderWithLink(`eth:${address}`)

    expect(getByText('This address is for another network (eth). Your Safe is on Gnosis Chain.')).toBeTruthy()
    expect(queryByText(address)).toBeNull()
    expect(getByTestId('recipient-input').props.value).toBe('')
  })

  it('rejects a linked value that is not an address', () => {
    const { getByText } = renderWithLink(faker.internet.url())

    expect(getByText('Not a valid address')).toBeTruthy()
  })

  it('continues without confirmation for an address the user typed', () => {
    const address = randomAddress()
    const { getByTestId, queryByTestId } = render(<SelectRecipientContainer />, { initialStore: storeWith() })

    fireEvent.changeText(getByTestId('recipient-input'), address)
    fireEvent.press(getByTestId('continue-button'))

    expect(queryByTestId('external-recipient-sheet')).toBeNull()
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/(send)/token', params: { recipientAddress: address } })
  })

  it('does not show or pass on the name of a contact saved only for another network', () => {
    const address = randomAddress()
    const contacts = {
      contacts: { [address]: { value: address, name: 'Other network contact', chainIds: ['1'] } },
      selectedContact: null,
    }
    const { getByTestId, queryByText } = render(<SelectRecipientContainer />, { initialStore: storeWith(contacts) })

    fireEvent.changeText(getByTestId('recipient-input'), address)
    fireEvent.press(getByTestId('continue-button'))

    expect(queryByText('Other network contact')).toBeNull()
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/(send)/token', params: { recipientAddress: address } })
  })

  it('shows and passes on the name of a contact saved for the active network', () => {
    const address = randomAddress()
    const contacts = {
      contacts: { [address]: { value: address, name: 'Alice', chainIds: [GNOSIS_CHAIN.chainId] } },
      selectedContact: null,
    }
    const { getByTestId, getByText } = render(<SelectRecipientContainer />, { initialStore: storeWith(contacts) })

    fireEvent.changeText(getByTestId('recipient-input'), address)
    fireEvent.press(getByTestId('continue-button'))

    expect(getByText('Alice')).toBeTruthy()
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(send)/token',
      params: { recipientAddress: address, recipientName: 'Alice' },
    })
  })

  it('asks to confirm a linked lookalike address when the user picks it over the saved contact', () => {
    const knownAddress = randomAddress()
    const lookalike = getAddress(`${knownAddress.slice(0, 10)}${'0'.repeat(24)}${knownAddress.slice(-8)}`.toLowerCase())
    const contacts = {
      contacts: { [knownAddress]: { value: knownAddress, name: 'Alice', chainIds: [GNOSIS_CHAIN.chainId] } },
      selectedContact: null,
    }
    const { getByTestId } = renderWithLink(lookalike, storeWith(contacts))

    fireEvent.press(getByTestId('suspicious-address-card'))

    expect(getByTestId('external-recipient-address')).toHaveTextContent(lookalike)
    expect(mockPush).not.toHaveBeenCalled()
  })
})
