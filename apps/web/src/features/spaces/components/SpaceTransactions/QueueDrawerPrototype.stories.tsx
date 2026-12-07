import type { Meta, StoryObj } from '@storybook/react'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type { TransactionQueuedItem } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { TransactionListItemType } from '@safe-global/store/gateway/types'
import { createMockStory } from '@/stories/mocks/createMockStory'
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

type Variant = {
  txInfo: TransactionQueuedItem['transaction']['txInfo']
  details?: StoryDetailsOverrides
  /** Put a signed transaction at #56 and a rival at the same nonce, so it waits and competes */
  conflicts?: boolean
}

/** The Workspace queue with the drawer open on this transaction, everything from the real app code */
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
      msw: { handlers: [txDetailsHandler(items, { [OPEN_ID]: details ?? {} }), ...setup.handlers] },
    },
    decorators: [setup.decorator],
  }
}

/**
 * Design prototype: the queue drawer for every transaction type and security state, on the full page. The security
 * banner, row tags, Security above everything but Summary, and conflicts under the nonce are proposals, not shipped.
 */
const meta = {
  title: 'Prototypes/Queue drawer',
  component: SpaceTransactionsPage,
  args: { spaceId: SPACE_ID },
  tags: ['skip-visual-test'],
} satisfies Meta<typeof SpaceTransactionsPage>

export default meta
type Story = StoryObj<typeof meta>

// Transaction types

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

export const Batch: Story = variant({ txInfo: multiSendTxInfo(4) })

export const Swap: Story = variant({ txInfo: swapOrderTxInfo({ kind: 'sell' }) })

export const Stake: Story = variant({ txInfo: stakingDepositTxInfo(2) })

export const VaultDeposit: Story = variant({ txInfo: vaultDepositTxInfo('Morpho') })

export const NestedSafeApproval: Story = variant({ txInfo: approveHashTxInfo(addressInfo('Parent Safe')) })

// Queue position

/** #56 is signed and waits to execute, and another transaction competes at #57 */
export const WaitingAndCompeting: Story = variant({ txInfo: sendEth(), conflicts: true })

// Security states

/** No findings: no banner, and Security shows what the checks say */
export const NoIssues: Story = variant({ txInfo: sendEth() })

/** Critical: it imitates an earlier transfer to a lookalike address */
export const LookalikeAddress: Story = variant({ txInfo: transferTxInfo(usdc({ imitation: true })) })

/** Critical: it delegate-calls a contract the app doesn't trust */
export const UnexpectedDelegateCall: Story = variant({
  txInfo: customTxInfo({ to: addressInfo(), methodName: 'multiSend' }),
  details: { operation: 1, trustedDelegateCallTarget: false },
})

/** Warning: anyone could have proposed it */
export const UntrustedTransaction: Story = variant({ txInfo: sendEth(), details: { trusted: false } })

/** Warning: a new guard changes who controls funds */
export const ControlChange: Story = variant({
  txInfo: settingsChangeTxInfo({ type: 'SET_GUARD', guard: addressInfo() }),
})

/** Several findings: the banner shows the worst and counts the rest */
export const SeveralIssues: Story = variant({
  txInfo: transferTxInfo(usdc({ imitation: true })),
  details: { trusted: false, operation: 1, trustedDelegateCallTarget: false },
})

/** Info only: no banner, just a tag on the row */
export const SendsToThisSafe: Story = variant({
  txInfo: { ...sendEth(), recipient: { value: SAFE_A } },
})
