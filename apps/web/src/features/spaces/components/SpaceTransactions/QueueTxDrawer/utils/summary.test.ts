import type { SettingsChangeTransaction, Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { chainBuilder } from '@/tests/builders/chains'
import { multiSendTxInfo } from '@/tests/builders/dataDecoded'
import { multisigExecutionInfoBuilder } from '@/tests/builders/queuedTransaction'
import {
  moduleExecutionDetailsBuilder,
  multisigExecutionDetailsBuilder,
  transactionDataBuilder,
  transactionDetailsBuilder,
} from '@/tests/builders/transactionDetails'
import { getCreatedBy, getFlowRows, getTypeRows, hasOwnSection } from './summary'
import {
  addressInfo,
  approveHashTxInfo,
  bridgeTxInfo,
  cancellationTxInfo,
  customTxInfo,
  drawerSource,
  execTransactionTxInfo,
  lifiSwapTxInfo,
  migrateTxInfo,
  NATIVE,
  queuedTx,
  randomAddress,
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

const SAFE_ADDRESS = randomAddress()
const safeParty = { kind: 'party', party: { address: SAFE_ADDRESS, name: undefined, logoUri: undefined } }
const creationTxInfo = { type: 'Creation', creator: addressInfo(), transactionHash: '0x' } as Transaction['txInfo']

const withThreshold = (txInfo: Transaction['txInfo'], confirmationsRequired: number): Transaction =>
  queuedTx(txInfo, { executionInfo: multisigExecutionInfoBuilder().with({ confirmationsRequired }).build() })

describe('getFlowRows', () => {
  const chain = chainBuilder().with({ chainId: '1', chainName: 'Ethereum', chainLogoUri: 'eth.png' }).build()
  const flow = (txInfo: Transaction['txInfo']) =>
    getFlowRows(drawerSource(queuedTx(txInfo), { safeAddress: SAFE_ADDRESS, chain, chains: [chain] }))

  it('lists the exact sell amount and the minimum buy amount of a sell order', () => {
    expect(flow(swapOrderTxInfo({ kind: 'sell' }))).toEqual([
      { label: 'Sell', value: expect.objectContaining({ kind: 'token', amount: '1 WETH', detail: undefined }) },
      { label: 'Buy', value: expect.objectContaining({ kind: 'token', amount: '3,000 USDC', detail: 'minimum' }) },
      { label: 'Network', value: { kind: 'network', name: 'Ethereum', logoUri: 'eth.png', tone: undefined } },
    ])
  })

  it('lists the maximum sell amount and the exact buy amount of a buy order', () => {
    const [sell, buy] = flow(swapOrderTxInfo({ kind: 'buy' }))

    expect(sell.value).toMatchObject({ detail: 'maximum' })
    expect(buy.value).toMatchObject({ detail: undefined })
  })

  it('qualifies neither amount of an order whose side is unknown', () => {
    const [sell, buy] = flow(swapOrderTxInfo({ kind: 'unknown' }))

    expect(sell.value).toMatchObject({ detail: undefined })
    expect(buy.value).toMatchObject({ detail: undefined })
  })

  it('lists the sell and buy amounts of a TWAP order', () => {
    expect(flow(twapOrderTxInfo()).map(({ label }) => label)).toEqual(['Sell', 'Buy', 'Network'])
  })

  it('names the network by its chain id when the chain is unknown', () => {
    const rows = getFlowRows(drawerSource(queuedTx(swapOrderTxInfo()), { chainId: '100', chain: undefined }))

    expect(rows[2]).toEqual({
      label: 'Network',
      value: { kind: 'network', name: 'Chain 100', logoUri: undefined, tone: undefined },
    })
  })

  it('lists the sell amount and the minimum buy amount of a LI.FI swap', () => {
    expect(flow(lifiSwapTxInfo())).toEqual([
      { label: 'Sell', value: expect.objectContaining({ amount: '2 DAI', detail: undefined }) },
      { label: 'Buy', value: expect.objectContaining({ amount: '1.99 USDC', detail: 'minimum' }) },
      { label: 'Network', value: expect.objectContaining({ name: 'Ethereum' }) },
    ])
  })

  it('names the source and destination networks of a bridge', () => {
    const optimism = chainBuilder().with({ chainId: '10', chainName: 'Optimism', chainLogoUri: 'op.png' }).build()
    const rows = getFlowRows(
      drawerSource(queuedTx(bridgeTxInfo('10')), { chain, chains: [chain, optimism], safeAddress: SAFE_ADDRESS }),
    )

    expect(rows).toEqual([
      { label: 'From', value: { kind: 'network', name: 'Ethereum', logoUri: 'eth.png', tone: undefined } },
      { label: 'To', value: { kind: 'network', name: 'Optimism', logoUri: 'op.png', tone: undefined } },
    ])
  })

  it('warns about a bridge to a network the app does not know', () => {
    expect(flow(bridgeTxInfo('999'))[1]).toEqual({
      label: 'To',
      value: { kind: 'network', name: 'Unknown network · 999', logoUri: undefined, tone: 'warning' },
    })
  })

  it.each([
    ['settings change', settingsChangeTxInfo({ type: 'CHANGE_THRESHOLD', threshold: 2 })],
    ['rejection', cancellationTxInfo()],
    ['migration', migrateTxInfo()],
  ])('shows only the Safe for a %s', (_, txInfo) => {
    expect(flow(txInfo)).toEqual([{ label: 'Safe', value: safeParty }])
  })

  it('goes from the Safe to the recipient of an outgoing transfer', () => {
    const txInfo = transferTxInfo({ type: 'NATIVE_COIN', value: '1' })

    expect(flow(txInfo)).toEqual([
      { label: 'From', value: safeParty },
      { label: 'To', value: { kind: 'party', party: expect.objectContaining({ address: txInfo.recipient.value }) } },
    ])
  })

  it('goes from the sender to the Safe for an incoming transfer', () => {
    const txInfo = transferTxInfo({ type: 'NATIVE_COIN', value: '1' }, 'INCOMING')

    expect(flow(txInfo)).toEqual([
      { label: 'From', value: { kind: 'party', party: expect.objectContaining({ address: txInfo.sender.value }) } },
      { label: 'To', value: safeParty },
    ])
  })

  it.each([
    ['stake', stakingDepositTxInfo(1)],
    ['withdraw request', stakingExitTxInfo(1)],
    ['claim', stakingWithdrawTxInfo()],
  ])('goes from the Safe via Kiln for a %s', (_, txInfo) => {
    expect(flow(txInfo)).toEqual([
      { label: 'From', value: safeParty },
      { label: 'Via', value: { kind: 'text', text: 'Kiln', tone: undefined } },
    ])
  })

  it('goes from the Safe to the vault for a deposit', () => {
    const txInfo = vaultDepositTxInfo('Morpho')

    expect(flow(txInfo)).toEqual([
      { label: 'From', value: safeParty },
      {
        label: 'To',
        value: { kind: 'party', party: { address: txInfo.vaultInfo.address, name: 'Morpho', logoUri: undefined } },
      },
    ])
  })

  it('goes from the vault to the Safe for a withdrawal', () => {
    const txInfo = vaultRedeemTxInfo('Morpho')

    expect(flow(txInfo)).toEqual([
      {
        label: 'From',
        value: { kind: 'party', party: { address: txInfo.vaultInfo.address, name: 'Morpho', logoUri: undefined } },
      },
      { label: 'To', value: safeParty },
    ])
  })

  it('goes from the Safe to the called contract for a contract call', () => {
    const to = addressInfo('Uniswap')

    expect(flow(customTxInfo({ to }))).toEqual([
      { label: 'From', value: safeParty },
      { label: 'To', value: { kind: 'party', party: { address: to.value, name: 'Uniswap', logoUri: undefined } } },
    ])
  })

  it('has no rows for any other type', () => {
    expect(flow(creationTxInfo)).toEqual([])
  })
})

describe('getTypeRows', () => {
  const rows = (tx: Transaction, overrides: Parameters<typeof drawerSource>[1] = {}) =>
    getTypeRows(drawerSource(tx, overrides), NATIVE)
  const party = (address: string, name?: string) => ({ kind: 'party', party: { address, name, logoUri: undefined } })
  const plain = (text: string) => ({ kind: 'text', text, tone: undefined })

  describe('settings changes', () => {
    const settingsRows = (settingsInfo: SettingsChangeTransaction['settingsInfo'], threshold = 2) =>
      rows(withThreshold(settingsChangeTxInfo(settingsInfo), threshold))

    it('names the added signer and the new threshold', () => {
      const owner = addressInfo('Alice')

      expect(settingsRows({ type: 'ADD_OWNER', owner, threshold: 3 }, 2)).toEqual([
        { label: 'Add signer', value: party(owner.value, 'Alice') },
        { label: 'Required confirmations', value: plain('2 → 3') },
      ])
    })

    it('names the removed signer and says the threshold is unchanged', () => {
      const owner = addressInfo('Bob')

      expect(settingsRows({ type: 'REMOVE_OWNER', owner, threshold: 2 }, 2)).toEqual([
        { label: 'Remove signer', value: party(owner.value, 'Bob') },
        { label: 'Required confirmations', value: plain('2 (unchanged)') },
      ])
    })

    it('names both signers of a swap', () => {
      const oldOwner = addressInfo('Old')
      const newOwner = addressInfo('New')

      expect(settingsRows({ type: 'SWAP_OWNER', oldOwner, newOwner })).toEqual([
        { label: 'Remove signer', value: party(oldOwner.value, 'Old') },
        { label: 'Add signer', value: party(newOwner.value, 'New') },
      ])
    })

    it('shows the threshold change', () => {
      expect(settingsRows({ type: 'CHANGE_THRESHOLD', threshold: 1 }, 2)).toEqual([
        { label: 'Required confirmations', value: plain('2 → 1') },
      ])
    })

    it('shows only the new threshold when the current one is unknown', () => {
      const tx = queuedTx(settingsChangeTxInfo({ type: 'CHANGE_THRESHOLD', threshold: 3 }), {
        executionInfo: { type: 'MODULE', address: addressInfo() },
      })

      expect(rows(tx)).toEqual([{ label: 'Required confirmations', value: plain('3') }])
    })

    it.each([
      ['ENABLE_MODULE', 'Enable module'],
      ['DISABLE_MODULE', 'Disable module'],
    ] as const)('names the module of %s', (type, verb) => {
      const allowanceModule = addressInfo('Allowance')

      expect(settingsRows({ type, module: allowanceModule })).toEqual([
        { label: 'Change', value: plain(`${verb} Allowance`) },
        { label: 'Module', value: party(allowanceModule.value, 'Allowance') },
      ])
    })

    it('names the guard', () => {
      const guard = addressInfo('Guard')

      expect(settingsRows({ type: 'SET_GUARD', guard })).toEqual([
        { label: 'Change', value: plain('Set guard Guard') },
        { label: 'Guard', value: party(guard.value, 'Guard') },
      ])
    })

    it('names the module guard', () => {
      const moduleGuard = addressInfo('ModGuard')

      expect(settingsRows({ type: 'SET_MODULE_GUARD', moduleGuard })).toEqual([
        { label: 'Change', value: plain('Set module guard ModGuard') },
        { label: 'Module guard', value: party(moduleGuard.value, 'ModGuard') },
      ])
    })

    it('names the fallback handler', () => {
      const handler = addressInfo('Handler')

      expect(settingsRows({ type: 'SET_FALLBACK_HANDLER', handler })).toEqual([
        { label: 'Change', value: plain('Set fallback handler Handler') },
        { label: 'Fallback handler', value: party(handler.value, 'Handler') },
      ])
    })

    it('names the new implementation', () => {
      const implementation = addressInfo('Safe 1.4.1')

      expect(settingsRows({ type: 'CHANGE_MASTER_COPY', implementation })).toEqual([
        { label: 'Change', value: plain('Update Safe to Safe 1.4.1') },
        { label: 'Implementation', value: party(implementation.value, 'Safe 1.4.1') },
      ])
    })

    it('only describes a change with nothing more to show', () => {
      expect(settingsRows({ type: 'DELETE_GUARD' })).toEqual([{ label: 'Change', value: plain('Remove guard') }])
    })
  })

  it('explains what a rejection does', () => {
    const tx = queuedTx(cancellationTxInfo(), {
      executionInfo: multisigExecutionInfoBuilder().with({ nonce: 7 }).build(),
    })

    expect(rows(tx)).toEqual([
      { label: 'Effect', value: plain('Sends no funds. Executing it replaces every other transaction with nonce #7.') },
      { label: 'Cost', value: plain('Gas only') },
    ])
  })

  it('explains a rejection that has no nonce without naming one', () => {
    const tx = queuedTx(cancellationTxInfo(), { executionInfo: { type: 'MODULE', address: addressInfo() } })

    expect(rows(tx)[0]).toEqual({
      label: 'Effect',
      value: plain('Sends no funds. Executing it replaces every other transaction at its nonce.'),
    })
  })

  it.each([
    ['native', { type: 'NATIVE_COIN', value: '1500000000000000000' }],
    [
      'ERC-20',
      {
        type: 'ERC20',
        tokenAddress: randomAddress(),
        value: '2500000',
        decimals: 6,
        tokenSymbol: 'USDC',
        logoUri: null,
        imitation: false,
      },
    ],
    ['NFT', { type: 'ERC721', tokenAddress: randomAddress(), tokenId: '7', tokenSymbol: 'PUNK' }],
  ] as const)('has no token row for a %s transfer: the summary line shows its amount', (_, transfer) => {
    expect(rows(queuedTx(transferTxInfo(transfer as Parameters<typeof transferTxInfo>[0])))).toEqual([])
  })

  it('names LI.FI for a LI.FI swap', () => {
    expect(rows(queuedTx(lifiSwapTxInfo()))).toEqual([{ label: 'Via', value: plain('LI.FI') }])
  })

  it('shows the amount, recipient and protocol of a bridge', () => {
    const txInfo = bridgeTxInfo('10')

    expect(rows(queuedTx(txInfo))).toEqual([
      { label: 'Amount', value: expect.objectContaining({ kind: 'token', amount: '5 USDC' }) },
      { label: 'Recipient', value: party(txInfo.recipient.value) },
      { label: 'Via', value: plain('LI.FI') },
    ])
  })

  it('shows the stake and its validators', () => {
    expect(rows(queuedTx(stakingDepositTxInfo(2)))).toEqual([
      { label: 'Stake', value: expect.objectContaining({ kind: 'token', amount: '64 ETH' }) },
      { label: 'Validators', value: plain('2 validators') },
    ])
  })

  it('shows the validators of a withdraw request', () => {
    expect(rows(queuedTx(stakingExitTxInfo(1)))).toEqual([{ label: 'Validators', value: plain('1 validator') }])
  })

  it('shows the claimed amount', () => {
    expect(rows(queuedTx(stakingWithdrawTxInfo()))).toEqual([
      { label: 'Claim', value: expect.objectContaining({ kind: 'token', amount: '1 ETH' }) },
    ])
  })

  it.each([
    ['deposit', vaultDepositTxInfo('Morpho')],
    ['withdrawal', vaultRedeemTxInfo('Morpho')],
  ])('shows the amount of a vault %s', (_, txInfo) => {
    expect(rows(queuedTx(txInfo))).toEqual([
      { label: 'Amount', value: expect.objectContaining({ kind: 'token', amount: '2.5 USDC' }) },
    ])
  })

  describe('nested Safe transactions', () => {
    const hash = '0x' + 'ab'.repeat(32)
    const approveDetails = transactionDetailsBuilder()
      .with({
        txData: transactionDataBuilder()
          .with({
            dataDecoded: {
              method: 'approveHash',
              parameters: [{ name: 'hashToApprove', type: 'bytes32', value: hash }],
            },
          })
          .build(),
      })
      .build()

    it('shows the approveHash call on the parent Safe and the hash it approves', () => {
      const tx = queuedTx(approveHashTxInfo(addressInfo('Parent Safe')))

      expect(rows(tx, { details: approveDetails })).toEqual([
        { label: 'Call', value: { kind: 'code', method: 'approveHash', target: 'Parent Safe' } },
        { label: 'Transaction hash', value: { kind: 'mono', text: hash } },
      ])
    })

    it('calls the target the parent Safe when it has no name', () => {
      const tx = queuedTx(approveHashTxInfo(addressInfo()))

      expect(rows(tx, { details: approveDetails })[0]).toEqual({
        label: 'Call',
        value: { kind: 'code', method: 'approveHash', target: 'the parent Safe' },
      })
    })

    it('shows the approved hash as loading while the details load', () => {
      const tx = queuedTx(approveHashTxInfo())

      expect(rows(tx, { detailsLoading: true })[1]).toEqual({ label: 'Transaction hash', value: { kind: 'loading' } })
    })

    it('says the approved hash is unknown when the details cannot decode it', () => {
      const tx = queuedTx(approveHashTxInfo())

      expect(rows(tx, { details: undefined })[1]).toEqual({
        label: 'Transaction hash',
        value: { kind: 'text', text: 'Unknown', tone: 'muted' },
      })
    })

    it('shows only the execTransaction call', () => {
      const tx = queuedTx(execTransactionTxInfo(addressInfo('Parent Safe')))

      expect(rows(tx)).toEqual([
        { label: 'Call', value: { kind: 'code', method: 'execTransaction', target: 'Parent Safe' } },
      ])
    })
  })

  it('describes a migration', () => {
    expect(rows(queuedTx(migrateTxInfo()))).toEqual([{ label: 'Change', value: plain('Migrate base contract') }])
  })

  it.each([
    ['contract call', customTxInfo({ methodName: 'approve' })],
    ['batch', multiSendTxInfo(2)],
    ['swap order', swapOrderTxInfo()],
    ['TWAP order', twapOrderTxInfo()],
    ['creation', creationTxInfo],
  ])('has no rows for a %s, which has its own section or nothing to show', (_, txInfo) => {
    expect(rows(queuedTx(txInfo))).toEqual([])
  })
})

describe('getCreatedBy', () => {
  const tx = queuedTx(customTxInfo())

  it('is loading while the details load', () => {
    expect(getCreatedBy(drawerSource(tx, { detailsLoading: true }))).toEqual({ kind: 'loading' })
  })

  it('names the proposer', () => {
    const proposer = addressInfo('Alice')
    const details = transactionDetailsBuilder()
      .with({ detailedExecutionInfo: multisigExecutionDetailsBuilder().with({ proposer }).build() })
      .build()

    expect(getCreatedBy(drawerSource(tx, { details }))).toEqual({
      kind: 'party',
      party: { address: proposer.value, name: 'Alice', logoUri: undefined },
      inline: true,
      tag: undefined,
    })
  })

  it('names the delegate and tags it as a proposer, over the listed owner', () => {
    const delegate = addressInfo('Delegate')
    const details = transactionDetailsBuilder()
      .with({
        detailedExecutionInfo: multisigExecutionDetailsBuilder()
          .with({ proposer: addressInfo('Alice'), proposedByDelegate: delegate })
          .build(),
      })
      .build()

    expect(getCreatedBy(drawerSource(tx, { details }))).toEqual({
      kind: 'party',
      party: { address: delegate.value, name: 'Delegate', logoUri: undefined },
      inline: true,
      tag: 'Proposer',
    })
  })

  it('names the delegate who proposed it when there is no proposer', () => {
    const delegate = addressInfo('Delegate')
    const details = transactionDetailsBuilder()
      .with({
        detailedExecutionInfo: multisigExecutionDetailsBuilder()
          .with({ proposer: null, proposedByDelegate: delegate })
          .build(),
      })
      .build()

    expect(getCreatedBy(drawerSource(tx, { details }))).toEqual({
      kind: 'party',
      party: { address: delegate.value, name: 'Delegate', logoUri: undefined },
      inline: true,
      tag: 'Proposer',
    })
  })

  it('says unknown when nobody is named', () => {
    const details = transactionDetailsBuilder()
      .with({
        detailedExecutionInfo: multisigExecutionDetailsBuilder()
          .with({ proposer: null, proposedByDelegate: null })
          .build(),
      })
      .build()

    expect(getCreatedBy(drawerSource(tx, { details }))).toEqual({ kind: 'text', text: 'Unknown', tone: 'muted' })
  })

  it('says unknown for a module transaction', () => {
    const details = transactionDetailsBuilder()
      .with({ detailedExecutionInfo: moduleExecutionDetailsBuilder().build() })
      .build()

    expect(getCreatedBy(drawerSource(tx, { details }))).toEqual({ kind: 'text', text: 'Unknown', tone: 'muted' })
  })

  it('says unknown when the details are missing', () => {
    expect(getCreatedBy(drawerSource(tx, { details: undefined }))).toEqual({
      kind: 'text',
      text: 'Unknown',
      tone: 'muted',
    })
  })
})

describe('hasOwnSection', () => {
  it.each([
    ['batch', multiSendTxInfo(2)],
    ['swap order', swapOrderTxInfo()],
    ['TWAP order', twapOrderTxInfo()],
    ['contract call', customTxInfo({ methodName: 'approve' })],
  ])('is true for a %s', (_, txInfo) => {
    expect(hasOwnSection(queuedTx(txInfo))).toBe(true)
  })

  it.each([
    ['rejection', cancellationTxInfo()],
    ['nested approveHash', approveHashTxInfo()],
    ['nested execTransaction', execTransactionTxInfo()],
    ['migration', migrateTxInfo()],
    ['transfer', transferTxInfo({ type: 'NATIVE_COIN', value: '1' })],
    ['LI.FI swap', lifiSwapTxInfo()],
    ['settings change', settingsChangeTxInfo({ type: 'DELETE_GUARD' })],
  ])('is false for a %s', (_, txInfo) => {
    expect(hasOwnSection(queuedTx(txInfo))).toBe(false)
  })
})
