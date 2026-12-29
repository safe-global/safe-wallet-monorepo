import type { Meta, StoryObj } from '@storybook/react'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type { SpaceTransactionQueuedItem } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { TransactionListItemType } from '@safe-global/store/gateway/types'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { mockUser } from '@/stories/mocks/handlers'
import { multiSendTxInfo } from '@/tests/builders/dataDecoded'
import SpaceTransactionsPage from './Page'
import {
  approveHashTxInfo,
  addressInfo,
  cancellationTxInfo,
  customTxInfo,
  settingsChangeTxInfo,
  stakingDepositTxInfo,
  swapOrderTxInfo,
  transferTxInfo,
  vaultDepositTxInfo,
} from './QueueTxDrawer/utils/test-helpers'
import {
  OWNERS,
  queuedItem,
  SAFE_A,
  SPACE_QUEUE_URL,
  toQueuePage,
  txDetailsHandler,
  type StoryDetailsOverrides,
} from './SpaceTransactionQueue.storyData'

// Same addresses on every load
faker.seed(7)

const SPACE_ID = '1'
const OPEN_ID = 'prototype-open'
const ONE_ETH = '1000000000000000000'

const usdc = (overrides: { imitation?: boolean; trusted?: boolean } = {}) =>
  ({
    type: 'ERC20',
    tokenAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    tokenName: 'USD Coin',
    tokenSymbol: 'USDC',
    decimals: 6,
    value: '2500000000',
    logoUri: null,
    trusted: overrides.trusted ?? true,
    imitation: overrides.imitation ?? false,
  }) as const

const sendEth = () => transferTxInfo({ type: 'NATIVE_COIN', value: ONE_ETH })

// Before the default members mock, so it wins
const MEMBERS_HANDLER = http.get(/\/v1\/spaces\/[^/]+\/members$/, () =>
  HttpResponse.json({
    members: [
      {
        id: 1,
        role: 'ADMIN',
        status: 'ACTIVE',
        name: 'Admin User',
        invitedBy: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        user: { id: mockUser.id, status: 'ACTIVE', email: null, address: null },
      },
      {
        id: 2,
        role: 'MEMBER',
        status: 'ACTIVE',
        name: 'Max',
        invitedBy: 1,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        user: { id: 2, status: 'ACTIVE', email: 'max@example.com', address: OWNERS[1].value },
      },
      {
        id: 3,
        role: 'MEMBER',
        status: 'ACTIVE',
        name: 'Treasury',
        invitedBy: 1,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        user: { id: 3, status: 'ACTIVE', email: null, address: OWNERS[2].value },
      },
    ],
  }),
)

type Variant = {
  txInfo: SpaceTransactionQueuedItem['transaction']['txInfo']
  details?: StoryDetailsOverrides
  /** Waits on a signed #56 and competes with another #57 */
  conflicts?: boolean
}

const variant = ({ txInfo, details, conflicts }: Variant): Story => {
  const nonce = conflicts ? 57 : 56
  const open = queuedItem(OPEN_ID, nonce, txInfo)
  const blocker = queuedItem('prototype-blocker', 56, sendEth(), 2)
  const rival = queuedItem('prototype-rival', 57, sendEth(), 0)
  const fillers = [queuedItem('prototype-later-1', 58, sendEth()), queuedItem('prototype-later-2', 59, sendEth())]
  const items = conflicts ? [blocker, open, rival, ...fillers] : [open, ...fillers]
  const setup = createMockStory({
    scenario: 'efSafe',
    wallet: 'owner',
    authenticated: true,
    pathname: '/spaces/transactions',
    query: { spaceId: SPACE_ID, tx: OPEN_ID },
    layout: 'paper',
    shadcn: true,
    handlers: [
      http.get(SPACE_QUEUE_URL, () =>
        HttpResponse.json(
          toQueuePage([
            {
              safeAddress: SAFE_A,
              chains: [
                {
                  chainId: '1',
                  items: [
                    { type: TransactionListItemType.LABEL, label: 'Next' },
                    items[0],
                    { type: TransactionListItemType.LABEL, label: 'Queued' },
                    ...items.slice(1),
                  ],
                },
              ],
            },
          ]),
        ),
      ),
    ],
  })
  return {
    parameters: {
      ...setup.parameters,
      msw: { handlers: [MEMBERS_HANDLER, txDetailsHandler(items, { [OPEN_ID]: details ?? {} }), ...setup.handlers] },
    },
    decorators: [setup.decorator],
  }
}

/** Design prototype. Not shipped. */
const meta = {
  title: 'Features/Spaces/Transactions/QueueDrawerPrototype',
  component: SpaceTransactionsPage,
  args: { spaceId: SPACE_ID },
  tags: ['skip-visual-test'],
} satisfies Meta<typeof SpaceTransactionsPage>

export default meta
type Story = StoryObj<typeof meta>

export const SendEth: Story = variant({ txInfo: sendEth() })

export const SendToken: Story = variant({ txInfo: transferTxInfo(usdc()) })

export const AddSigner: Story = variant({
  txInfo: settingsChangeTxInfo({ type: 'ADD_OWNER', owner: addressInfo('Max'), threshold: 2 }),
})

export const SetGuard: Story = variant({
  txInfo: settingsChangeTxInfo({ type: 'SET_GUARD', guard: addressInfo('Allowlist guard') }),
})

export const Rejection: Story = variant({ txInfo: cancellationTxInfo() })

export const ContractCall: Story = variant({
  txInfo: customTxInfo({ to: addressInfo('Uniswap'), methodName: 'approve' }),
})

const TOKEN = `0x${'a1'.repeat(20)}`
const SPENDER = `0x${'b2'.repeat(20)}`
const PAYEE = `0x${'c3'.repeat(20)}`
const BATCH_HEX = `0x8d80ff0a${'0'.repeat(56)}20${'00a1'.repeat(40)}${'0'.repeat(48)}095ea7b3${'0'.repeat(24)}${'b2'.repeat(20)}`

const tokenCall = (method: string, parameters: { name: string; type: string; value: string }[]) => ({
  operation: 0,
  to: TOKEN,
  value: '0',
  data: '0xa9059cbb',
  dataDecoded: { method, parameters },
})

/** Each action opens to its decoded parameters; Transaction data shows the hex with show more and copy */
export const Batch: Story = variant({
  txInfo: multiSendTxInfo(3),
  details: {
    txData: {
      hexData: BATCH_HEX,
      dataDecoded: {
        method: 'multiSend',
        parameters: [
          {
            name: 'transactions',
            type: 'bytes',
            value: BATCH_HEX,
            valueDecoded: [
              tokenCall('approve', [
                { name: 'spender', type: 'address', value: SPENDER },
                { name: 'amount', type: 'uint256', value: '2500000000' },
              ]),
              tokenCall('transfer', [
                { name: 'to', type: 'address', value: PAYEE },
                { name: 'value', type: 'uint256', value: '1500000000' },
              ]),
              { operation: 0, to: PAYEE, value: ONE_ETH, data: null, dataDecoded: null },
            ],
          },
        ],
      },
    },
  },
})

export const Swap: Story = variant({ txInfo: swapOrderTxInfo({ kind: 'sell' }) })

export const Stake: Story = variant({ txInfo: stakingDepositTxInfo(2) })

export const VaultDeposit: Story = variant({ txInfo: vaultDepositTxInfo('Morpho') })

export const NestedSafeApproval: Story = variant({ txInfo: approveHashTxInfo(addressInfo('Parent Safe')) })

export const WaitingAndCompeting: Story = variant({ txInfo: sendEth(), conflicts: true })

export const LookalikeAddress: Story = variant({ txInfo: transferTxInfo(usdc({ imitation: true })) })

export const UnexpectedDelegateCall: Story = variant({
  txInfo: customTxInfo({ to: addressInfo(), methodName: 'execute' }),
  details: { operation: 1, trustedDelegateCallTarget: false },
})

export const TrustedDelegateCall: Story = variant({
  txInfo: multiSendTxInfo(3),
  details: { operation: 1, trustedDelegateCallTarget: true },
})

export const UntrustedTransaction: Story = variant({ txInfo: sendEth(), details: { trusted: false } })

export const SeveralIssues: Story = variant({
  txInfo: transferTxInfo(usdc({ imitation: true })),
  details: { trusted: false, operation: 1, trustedDelegateCallTarget: false },
})

export const SendsToThisSafe: Story = variant({
  txInfo: { ...sendEth(), recipient: { value: SAFE_A } },
})
