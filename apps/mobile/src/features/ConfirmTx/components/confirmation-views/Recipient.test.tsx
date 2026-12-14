import React from 'react'
import { faker } from '@faker-js/faker'
import type { MultisigExecutionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { render, within } from '@/src/tests/test-utils'
import type { Address } from '@/src/types/address'
import { BridgeTransaction } from './BridgeTransaction/BridgeTransaction'
import { LifiSwapTransaction } from './LifiSwapTransaction/LifiSwapTransaction'

jest.mock('@/src/components/ActionsRow', () => ({ ActionsRow: () => null }))
jest.mock('@/src/components/ParametersButton', () => ({ ParametersButton: () => null }))
jest.mock('@/src/components/ChainIndicator', () => ({ ChainIndicator: () => null }))
jest.mock('./LifiSwapTransaction/LifiSwapHeader', () => ({ LifiSwapHeader: () => null }))

const token = { address: faker.finance.ethereumAddress(), name: 'Ether', symbol: 'ETH', decimals: 18, trusted: true }

function review(bridge: boolean, value: string) {
  const txId = faker.string.uuid()
  const common = {
    fromToken: token,
    toToken: token,
    fromAmount: '100',
    toAmount: '99',
    fees: null,
    recipient: { value, name: 'GnosisSafeProxy' },
  }

  return bridge ? (
    <BridgeTransaction
      txId={txId}
      txInfo={{
        ...common,
        type: 'SwapAndBridge',
        toChain: '137',
        status: 'AWAITING_EXECUTION',
        substatus: 'AWAITING_EXECUTION',
        explorerUrl: null,
      }}
    />
  ) : (
    <LifiSwapTransaction
      txId={txId}
      txInfo={{ ...common, type: 'Swap', lifiExplorerUrl: null }}
      executionInfo={{ submittedAt: Date.now() } as MultisigExecutionDetails}
    />
  )
}

describe.each([
  { bridge: true, chain: '137' },
  { bridge: false, chain: '1' },
])('recipient on chain $chain', ({ bridge, chain }) => {
  it.each([true, false])('renders the full address and icon with a matching contact: %s', (saved) => {
    const value = faker.finance.ethereumAddress().toLowerCase()
    const name = faker.person.fullName()
    const contact = { value, name, chainIds: [saved ? chain : '10'] }
    const initialStore = {
      activeSafe: { chainId: '1', address: faker.finance.ethereumAddress() as Address },
      addressBook: { contacts: { [value]: contact }, selectedContact: null },
    }

    const { getByTestId } = render(review(bridge, value), { initialStore })
    const recipient = within(getByTestId('hash-display'))

    expect(recipient.getByText(saved ? name : 'GnosisSafeProxy')).toBeTruthy()
    expect(recipient.getByText(value)).toBeTruthy()
    expect(recipient.getByTestId('identicon-image-container')).toBeTruthy()
    expect(recipient.getByTestId('hash-display-external-link-button')).toBeTruthy()
  })
})
