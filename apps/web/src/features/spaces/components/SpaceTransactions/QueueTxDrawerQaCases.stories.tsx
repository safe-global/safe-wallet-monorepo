import type { Meta, StoryObj } from '@storybook/react'
import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import type { SpaceTransactionQueuedItem } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { TransactionListItemType } from '@safe-global/store/gateway/types'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import { getLatestSpendingLimitAddress } from '@/features/spending-limits/public/services/spendingLimitDeployments'
import { createMockStory } from '@/stories/mocks/createMockStory'
import { multiSendTxInfo } from '@/tests/builders/dataDecoded'
import SpaceTransactionsPage from './Page'
import {
  addressInfo,
  approveHashHexData,
  approveHashTxInfo,
  bridgeTxInfo,
  cancellationTxInfo,
  customTxInfo,
  lifiSwapTxInfo,
  migrateTxDetails,
  migrateTxInfo,
  orderAppData,
  settingsChangeTxInfo,
  stakingDepositTxInfo,
  stakingExitTxInfo,
  stakingWithdrawTxInfo,
  swapOrderTxInfo,
  tokenInfo,
  transferTxInfo,
  twapOrderTxInfo,
  vaultDepositTxInfo,
  vaultRedeemTxInfo,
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
faker.seed(42)

const SPACE_ID = '1'
const OPEN_ID = 'qa-case'
const NONCE = 42
const CHILD_SAFE = `0x${'86'.repeat(20)}`
const CHILD_HASH = `0x${'ab'.repeat(32)}`
const GRANDCHILD_SAFE = `0x${'4b'.repeat(20)}`
const GRANDCHILD_HASH = `0x${'cd'.repeat(32)}`
const OTHER_ACCOUNT = `0x${'68'.repeat(20)}`
const AAVE_POOL = `0x${'87'.repeat(20)}`
const CONTRACT = { value: `0x${'1f'.repeat(20)}`, name: 'Example NFT' }

const units = (amount: number, decimals: number): string =>
  (BigInt(Math.round(amount * 1e6)) * 10n ** BigInt(decimals - 6)).toString()

const token = (symbol: string, decimals = 18) => tokenInfo({ symbol, name: symbol, decimals })
const SAFE_TOKEN = token('SAFE')
const COW = token('COW')
const DAI = token('DAI')
const USDC = token('USDC', 6)
const IN_7_DAYS = Math.floor(new Date('2027-01-05T12:00:00Z').getTime() / 1000)

type QaCase = {
  txInfo: SpaceTransactionQueuedItem['transaction']['txInfo']
  details?: StoryDetailsOverrides
}

const decoded = (method: string, parameters: Array<{ name: string; type: string; value: string }>) => ({
  dataDecoded: { method, parameters },
})

const order = {
  status: 'presignaturePending' as const,
  owner: SAFE_A,
  validUntil: IN_7_DAYS,
  explorerUrl: 'https://explorer.cow.fi/orders/0xce50115a',
}

const batchCall = (to: string, method: string, parameters: Array<{ name: string; type: string; value: string }>) => ({
  operation: 0,
  to,
  value: '0',
  data: '0x12345678',
  dataDecoded: { method, parameters },
})

const batch = (calls: unknown[]): StoryDetailsOverrides => ({
  operation: 1,
  trustedDelegateCallTarget: true,
  txData: decoded('multiSend', [{ name: 'transactions', type: 'bytes', value: '0x', valueDecoded: calls } as never]),
})

const tokenIndex = (...tokens: Array<ReturnType<typeof token>>) => ({
  tokenInfoIndex: Object.fromEntries(tokens.map((info) => [info.address, { ...info, type: 'ERC20' as const }])),
})

/** An approval of `amount` of `sold`, then the order call, as a swap that needs an allowance */
const approveThen = (
  sold: ReturnType<typeof token>,
  amount: string,
  spender: string,
  call: ReturnType<typeof batchCall>,
): StoryDetailsOverrides => {
  const details = batch([
    batchCall(sold.address, 'approve', [
      { name: 'spender', type: 'address', value: spender },
      { name: 'amount', type: 'uint256', value: amount },
    ]),
    call,
  ])
  return { ...details, txData: { ...details.txData, ...tokenIndex(sold) } }
}

const COW_RELAYER = `0x${'c9'.repeat(20)}`
const LIFI_DIAMOND = `0x${'1a'.repeat(20)}`
const LIFI_EXPLORER = `https://explorer.li.fi/tx/0x${'5e'.repeat(32)}`

const preSign = batchCall(`0x${'90'.repeat(20)}`, 'setPreSignature', [
  { name: 'orderUid', type: 'bytes', value: `0xce50115a${'0'.repeat(104)}` },
  { name: 'signed', type: 'bool', value: 'true' },
])

/** The cases in QA's Workspace drawer vs Safe level comparison, with its amounts */
const CASES = {
  tokenTransfer: {
    txInfo: transferTxInfo({
      type: 'ERC20',
      tokenAddress: USDC.address,
      tokenName: 'USD Coin',
      tokenSymbol: 'USDC',
      decimals: 6,
      value: units(2500, 6),
      logoUri: null,
      trusted: true,
      imitation: false,
    }),
  },
  contractCallDecoded: {
    txInfo: customTxInfo({ to: CONTRACT, methodName: 'setApprovalForAll', value: '0' }),
    details: {
      txData: {
        to: CONTRACT,
        ...decoded('setApprovalForAll', [
          { name: 'operator', type: 'address', value: OTHER_ACCOUNT },
          { name: 'approved', type: 'bool', value: 'true' },
        ]),
      },
    },
  },
  contractCallUndecoded: {
    txInfo: customTxInfo({ to: CONTRACT, methodName: null, value: '0' }),
    details: { txData: { to: CONTRACT, hexData: `0xdeadbeef${'0'.repeat(56)}`, dataDecoded: null } },
  },
  addSigner: {
    txInfo: settingsChangeTxInfo({ type: 'ADD_OWNER', owner: addressInfo('Carol'), threshold: 2 }),
  },
  enableModule: {
    txInfo: settingsChangeTxInfo({ type: 'ENABLE_MODULE', module: addressInfo() }),
  },
  deleteGuard: {
    txInfo: settingsChangeTxInfo({
      type: 'DELETE_GUARD',
      guard: { value: `0x${'9a'.repeat(20)}`, name: 'Example guard' },
    }),
  },
  setFallbackHandlerUnofficial: {
    txInfo: settingsChangeTxInfo({ type: 'SET_FALLBACK_HANDLER', handler: addressInfo() }),
    details: {
      txData: decoded('setFallbackHandler', [{ name: 'handler', type: 'address', value: `0x${'2a'.repeat(20)}` }]),
    },
  },
  onChainRejection: { txInfo: cancellationTxInfo() },
  cowSwapSell: {
    txInfo: swapOrderTxInfo({
      ...order,
      kind: 'sell',
      sellToken: SAFE_TOKEN,
      buyToken: COW,
      sellAmount: units(10, 18),
      buyAmount: units(2.5823, 18),
      receiver: CHILD_SAFE,
      fullAppData: orderAppData('market'),
    }),
    details: approveThen(SAFE_TOKEN, units(10, 18), COW_RELAYER, preSign),
  },
  cowSwapBuy: {
    txInfo: swapOrderTxInfo({
      ...order,
      kind: 'buy',
      sellToken: COW,
      buyToken: SAFE_TOKEN,
      sellAmount: units(3.48227, 18),
      buyAmount: units(2, 18),
      receiver: OTHER_ACCOUNT,
      fullAppData: orderAppData('market'),
    }),
    details: approveThen(COW, units(3.48227, 18), COW_RELAYER, preSign),
  },
  limitOrder: {
    txInfo: swapOrderTxInfo({
      ...order,
      kind: 'sell',
      sellToken: DAI,
      buyToken: USDC,
      sellAmount: units(10, 18),
      buyAmount: units(18.86435, 6),
      executedSellAmount: '0',
      executedBuyAmount: '0',
      receiver: null,
      fullAppData: orderAppData('limit'),
    }),
    details: approveThen(DAI, units(10, 18), COW_RELAYER, preSign),
  },
  twapOrder: {
    txInfo: twapOrderTxInfo({
      ...order,
      kind: 'sell',
      sellToken: DAI,
      buyToken: USDC,
      sellAmount: units(10, 18),
      buyAmount: units(18.86435, 6),
      executedSellAmount: '0',
      executedBuyAmount: '0',
      numberOfParts: '4',
      partSellAmount: units(2.5, 18),
      minPartLimit: units(4.71609, 6),
      timeBetweenParts: 1800,
      receiver: OTHER_ACCOUNT,
    }),
    details: approveThen(
      DAI,
      units(10, 18),
      COW_RELAYER,
      batchCall(`0x${'fd'.repeat(20)}`, 'createWithContext', [
        { name: 'params', type: 'tuple', value: '[…]' },
        { name: 'dispatch', type: 'bool', value: 'true' },
      ]),
    ),
  },
  lifiSwap: {
    txInfo: {
      ...lifiSwapTxInfo(),
      fromToken: DAI,
      fromAmount: units(10, 18),
      toToken: USDC,
      toAmount: units(9.95, 6),
      recipient: { value: SAFE_A },
      fees: { tokenAddress: DAI.address, integratorFee: units(0.025, 18), lifiFee: '0' },
      lifiExplorerUrl: LIFI_EXPLORER,
    },
    details: approveThen(
      DAI,
      units(10, 18),
      LIFI_DIAMOND,
      batchCall(LIFI_DIAMOND, 'swapTokensSingleV3ERC20ToERC20', [
        { name: '_transactionId', type: 'bytes32', value: `0x${'ab'.repeat(32)}` },
        { name: '_minAmountOut', type: 'uint256', value: units(9.95, 6) },
      ]),
    ),
  },
  bridge: {
    txInfo: {
      ...bridgeTxInfo('137'),
      fromToken: USDC,
      fromAmount: units(5, 6),
      recipient: { value: SAFE_A },
      fees: { tokenAddress: USDC.address, integratorFee: units(0.025, 6), lifiFee: units(0.0125, 6) },
      explorerUrl: LIFI_EXPLORER,
    },
    details: approveThen(
      USDC,
      units(5.0375, 6),
      LIFI_DIAMOND,
      batchCall(LIFI_DIAMOND, 'startBridgeTokensViaAcrossV3', [
        { name: '_bridgeData', type: 'tuple', value: '[…]' },
        { name: '_acrossData', type: 'tuple', value: '[…]' },
      ]),
    ),
  },
  stakingDeposit: { txInfo: stakingDepositTxInfo(2) },
  stakingExit: { txInfo: stakingExitTxInfo(1) },
  stakingWithdraw: { txInfo: { ...stakingWithdrawTxInfo(), value: units(32, 18) } },
  earnVaultDeposit: { txInfo: { ...vaultDepositTxInfo('Morpho USDC Vault'), value: units(4.27697, 6) } },
  earnVaultRedeem: { txInfo: { ...vaultRedeemTxInfo('Morpho USDC Vault'), value: units(5.7031, 6) } },
  spendingLimit: {
    txInfo: customTxInfo({ to: { value: getLatestSpendingLimitAddress('1') ?? '' }, methodName: 'setAllowance' }),
    details: {
      txData: decoded('setAllowance', [
        { name: 'delegate', type: 'address', value: OTHER_ACCOUNT },
        { name: 'token', type: 'address', value: ZERO_ADDRESS },
        { name: 'allowanceAmount', type: 'uint96', value: units(1, 18) },
        { name: 'resetTimeMin', type: 'uint16', value: '1440' },
        { name: 'resetBaseMin', type: 'uint32', value: '0' },
      ]),
    },
  },
  migrateToL2: {
    txInfo: { ...migrateTxInfo(), methodName: 'migrateToL2' },
    details: { operation: 1, txData: migrateTxDetails().txData as unknown as Record<string, unknown> },
  },
  batchTransfers: {
    txInfo: multiSendTxInfo(2),
    details: batch([
      batchCall(USDC.address, 'transfer', [
        { name: 'to', type: 'address', value: OTHER_ACCOUNT },
        { name: 'value', type: 'uint256', value: units(100, 6) },
      ]),
      { operation: 0, to: CHILD_SAFE, value: units(0.5, 18), data: null, dataDecoded: null },
    ]),
  },
  batchContractCalls: {
    txInfo: multiSendTxInfo(4),
    details: batch([
      batchCall(USDC.address, 'approve', [
        { name: 'spender', type: 'address', value: AAVE_POOL },
        { name: 'amount', type: 'uint256', value: '1000000000' },
      ]),
      batchCall(AAVE_POOL, 'supply', [
        { name: 'asset', type: 'address', value: USDC.address },
        { name: 'amount', type: 'uint256', value: '1000000000' },
        { name: 'onBehalfOf', type: 'address', value: SAFE_A },
        { name: 'referralCode', type: 'uint16', value: '0' },
      ]),
      batchCall(CONTRACT.value, 'setApprovalForAll', [
        { name: 'operator', type: 'address', value: OTHER_ACCOUNT },
        { name: 'approved', type: 'bool', value: 'true' },
      ]),
      batchCall(`0x${'7a'.repeat(20)}`, 'swapExactTokensForTokens', [
        { name: 'amountIn', type: 'uint256', value: '1000000000' },
        { name: 'amountOutMin', type: 'uint256', value: '490000000000000000000' },
        { name: 'path', type: 'address[]', value: [USDC.address, DAI.address] as never },
        { name: 'to', type: 'address', value: SAFE_A },
        { name: 'deadline', type: 'uint256', value: '1767225600' },
      ]),
    ]),
  },
  batchWithDelegateCall: {
    txInfo: multiSendTxInfo(2),
    details: batch([
      batchCall(USDC.address, 'approve', [
        { name: 'spender', type: 'address', value: OTHER_ACCOUNT },
        { name: 'amount', type: 'uint256', value: '1000000000' },
      ]),
      { ...batchCall(OTHER_ACCOUNT, 'execute', []), operation: 1 },
    ]),
  },
} satisfies Record<string, QaCase>

type CaseName = keyof typeof CASES

/** The parent Safe approves the child Safe's transaction, as in QA's nested cases */
/** Approves `hash` on `safe`, decoded as the gateway sends it */
const nestedApproval = (safe: { value: string; name: string }, hash: string): QaCase => ({
  txInfo: approveHashTxInfo(safe),
  details: {
    txData: {
      to: { value: safe.value },
      value: '0',
      hexData: approveHashHexData(hash),
      ...decoded('approveHash', [{ name: 'hashToApprove', type: 'bytes32', value: hash }]),
    },
  },
})

const NESTED_APPROVAL = nestedApproval({ value: CHILD_SAFE, name: 'Child Safe' }, CHILD_HASH)

const story = (opened: QaCase, child?: QaCase, grandchild?: QaCase): Story => {
  const open = queuedItem(OPEN_ID, NONCE, opened.txInfo)
  const children = [
    ...(child ? [queuedItem(CHILD_HASH, NONCE, child.txInfo)] : []),
    ...(grandchild ? [queuedItem(GRANDCHILD_HASH, NONCE, grandchild.txInfo)] : []),
  ]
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
              chains: [{ chainId: '1', items: [{ type: TransactionListItemType.LABEL, label: 'Next' }, open] }],
            },
          ]),
        ),
      ),
    ],
  })
  const overrides = {
    [OPEN_ID]: opened.details ?? {},
    ...(child && { [CHILD_HASH]: { ...child.details, safeAddress: CHILD_SAFE } }),
    ...(grandchild && { [GRANDCHILD_HASH]: { ...grandchild.details, safeAddress: GRANDCHILD_SAFE } }),
  }
  return {
    parameters: {
      ...setup.parameters,
      msw: { handlers: [txDetailsHandler([open, ...children], overrides), ...setup.handlers] },
    },
    decorators: [setup.decorator],
  }
}

const usual = (name: CaseName): Story => story(CASES[name])
const nested = (name: CaseName): Story => story(NESTED_APPROVAL, CASES[name])

/** QA's comparison cases, each run through the real drawer with the transaction's fake details */
const meta = {
  title: 'Features/Spaces/Transactions/QueueTxDrawer QA cases',
  component: SpaceTransactionsPage,
  args: { spaceId: SPACE_ID },
} satisfies Meta<typeof SpaceTransactionsPage>

export default meta
type Story = StoryObj<typeof meta>

export const TokenTransfer: Story = usual('tokenTransfer')
export const ContractCallDecoded: Story = usual('contractCallDecoded')
export const ContractCallUndecoded: Story = usual('contractCallUndecoded')
export const AddSigner: Story = usual('addSigner')
export const EnableModule: Story = usual('enableModule')
export const DeleteGuard: Story = usual('deleteGuard')
export const SetFallbackHandlerUnofficial: Story = usual('setFallbackHandlerUnofficial')
export const OnChainRejection: Story = usual('onChainRejection')
export const CowSwapSellOrder: Story = usual('cowSwapSell')
export const CowSwapBuyOrder: Story = usual('cowSwapBuy')
export const LimitOrder: Story = usual('limitOrder')
export const TwapOrder: Story = usual('twapOrder')
export const LifiSwap: Story = usual('lifiSwap')
export const Bridge: Story = usual('bridge')
export const StakingDeposit: Story = usual('stakingDeposit')
export const StakingExit: Story = usual('stakingExit')
export const StakingWithdraw: Story = usual('stakingWithdraw')
export const EarnVaultDeposit: Story = usual('earnVaultDeposit')
export const EarnVaultRedeem: Story = usual('earnVaultRedeem')
export const SpendingLimit: Story = usual('spendingLimit')
export const MigrateToL2: Story = usual('migrateToL2')
export const BatchTransfers: Story = usual('batchTransfers')
export const BatchContractCalls: Story = usual('batchContractCalls')
export const BatchWithDelegateCall: Story = usual('batchWithDelegateCall')

export const NestedTokenTransfer: Story = nested('tokenTransfer')
export const NestedContractCallDecoded: Story = nested('contractCallDecoded')
export const NestedContractCallUndecoded: Story = nested('contractCallUndecoded')
export const NestedAddSigner: Story = nested('addSigner')
export const NestedEnableModule: Story = nested('enableModule')
export const NestedDeleteGuard: Story = nested('deleteGuard')
export const NestedSetFallbackHandlerUnofficial: Story = nested('setFallbackHandlerUnofficial')
export const NestedOnChainRejection: Story = nested('onChainRejection')
export const NestedCowSwapSellOrder: Story = nested('cowSwapSell')
export const NestedCowSwapBuyOrder: Story = nested('cowSwapBuy')
export const NestedLimitOrder: Story = nested('limitOrder')
export const NestedTwapOrder: Story = nested('twapOrder')
export const NestedLifiSwap: Story = nested('lifiSwap')
export const NestedBridge: Story = nested('bridge')
export const NestedStakingDeposit: Story = nested('stakingDeposit')
export const NestedStakingExit: Story = nested('stakingExit')
export const NestedStakingWithdraw: Story = nested('stakingWithdraw')
export const NestedEarnVaultDeposit: Story = nested('earnVaultDeposit')
export const NestedEarnVaultRedeem: Story = nested('earnVaultRedeem')
export const NestedSpendingLimit: Story = nested('spendingLimit')
export const NestedMigrateToL2: Story = nested('migrateToL2')
export const NestedBatchTransfers: Story = nested('batchTransfers')
export const NestedBatchContractCalls: Story = nested('batchContractCalls')
export const NestedInsideNested: Story = story(
  NESTED_APPROVAL,
  nestedApproval({ value: GRANDCHILD_SAFE, name: 'Grandchild Safe' }, GRANDCHILD_HASH),
  CASES.tokenTransfer,
)
