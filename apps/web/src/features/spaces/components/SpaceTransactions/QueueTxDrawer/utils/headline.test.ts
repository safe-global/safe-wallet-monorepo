import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { multisigExecutionInfoBuilder } from '@/tests/builders/queuedTransaction'
import { multiSendTxInfo } from '@/tests/builders/dataDecoded'
import { getTxHeadline } from './headline'
import {
  addressInfo,
  approveHashTxInfo,
  bridgeTxInfo,
  cancellationTxInfo,
  customTxInfo,
  execTransactionTxInfo,
  lifiSwapTxInfo,
  migrateTxInfo,
  NATIVE,
  queuedTx,
  settingsChangeTxInfo,
  stakingDepositTxInfo,
  stakingExitTxInfo,
  stakingWithdrawTxInfo,
  swapOrderTxInfo,
  transferTxInfo,
  twapOrderTxInfo,
  vaultDepositTxInfo,
  vaultRedeemTxInfo,
} from './test-helpers'

const headline = (txInfo: Transaction['txInfo']) => getTxHeadline(queuedTx(txInfo), NATIVE)

describe('getTxHeadline', () => {
  it('describes a settings change', () => {
    expect(headline(settingsChangeTxInfo({ type: 'CHANGE_THRESHOLD', threshold: 3 }))).toBe('Change threshold to 3')
  })

  it('names the nonce a rejection replaces', () => {
    const tx = queuedTx(cancellationTxInfo(), {
      executionInfo: multisigExecutionInfoBuilder().with({ nonce: 12 }).build(),
    })

    expect(getTxHeadline(tx)).toBe('Reject #12')
  })

  it('leaves out the nonce of a rejection that has none', () => {
    const tx = queuedTx(cancellationTxInfo(), { executionInfo: { type: 'MODULE', address: addressInfo() } })

    expect(getTxHeadline(tx)).toBe('Reject')
  })

  it('names the amount of an outgoing native transfer', () => {
    expect(headline(transferTxInfo({ type: 'NATIVE_COIN', value: '1500000000000000000' }))).toBe('Send 1.5 ETH')
  })

  it('names the amount of an incoming ERC-20 transfer', () => {
    const txInfo = transferTxInfo(
      {
        type: 'ERC20',
        tokenAddress: addressInfo().value,
        value: '2500000',
        decimals: 6,
        tokenSymbol: 'USDC',
        imitation: false,
      },
      'INCOMING',
    )

    expect(headline(txInfo)).toBe('Receive 2.5 USDC')
  })

  it('names the token of an NFT transfer', () => {
    const txInfo = transferTxInfo({
      type: 'ERC721',
      tokenAddress: addressInfo().value,
      tokenId: '7',
      tokenSymbol: 'PUNK',
    })

    expect(headline(txInfo)).toBe('Send 1 PUNK #7')
  })

  it('says send without an amount for a transfer of an unknown token type', () => {
    const txInfo = transferTxInfo({ type: 'UNKNOWN' } as unknown as Parameters<typeof transferTxInfo>[0])

    expect(headline(txInfo)).toBe('Send')
  })

  it.each([
    [1, 'Batch of 1 action'],
    [3, 'Batch of 3 actions'],
  ])('counts the actions of a batch of %i', (count, expected) => {
    expect(headline(multiSendTxInfo(count))).toBe(expected)
  })

  it('names the tokens of a swap order', () => {
    expect(headline(swapOrderTxInfo())).toBe('Swap WETH for USDC')
  })

  it('names the tokens of a TWAP order', () => {
    expect(headline(twapOrderTxInfo())).toBe('Swap WETH for USDC')
  })

  it('names the tokens of a LI.FI swap', () => {
    expect(headline(lifiSwapTxInfo())).toBe('Swap DAI for USDC')
  })

  it('names the token of a bridge', () => {
    expect(headline(bridgeTxInfo('10'))).toBe('Bridge USDC')
  })

  it('names the amount of a stake', () => {
    expect(headline(stakingDepositTxInfo(2))).toBe('Stake 64 ETH')
  })

  it.each([
    [1, 'Withdraw request for 1 validator'],
    [2, 'Withdraw request for 2 validators'],
  ])('counts the validators of a withdraw request for %i', (count, expected) => {
    expect(headline(stakingExitTxInfo(count))).toBe(expected)
  })

  it('names the amount of a staking claim', () => {
    expect(headline(stakingWithdrawTxInfo())).toBe('Claim 1 ETH')
  })

  it('names the amount of a vault deposit', () => {
    expect(headline(vaultDepositTxInfo('Morpho'))).toBe('Deposit 2.5 USDC')
  })

  it('names the amount of a vault withdrawal', () => {
    expect(headline(vaultRedeemTxInfo('Morpho'))).toBe('Withdraw 2.5 USDC')
  })

  it('describes a nested approveHash', () => {
    expect(headline(approveHashTxInfo())).toBe('Approve a nested Safe transaction')
  })

  it('describes a nested execTransaction', () => {
    expect(headline(execTransactionTxInfo())).toBe('Execute a nested Safe transaction')
  })

  it('describes a migration', () => {
    expect(headline(migrateTxInfo())).toBe('Migrate base contract')
  })

  it('names the method of a contract call', () => {
    expect(headline(customTxInfo({ methodName: 'transferOwnership' }))).toBe('Call transferOwnership')
  })

  it('says contract call when the method is unknown', () => {
    expect(headline(customTxInfo({ methodName: null }))).toBe('Contract call')
  })

  it('falls back to transaction for any other type', () => {
    const txInfo = { type: 'Creation', creator: addressInfo(), transactionHash: '0x' } as Transaction['txInfo']

    expect(headline(txInfo)).toBe('Transaction')
  })
})
