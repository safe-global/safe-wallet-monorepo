import type { SettingsChangeTransaction, Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { chainBuilder } from '@/tests/builders/chains'
import { multiSendTxInfo } from '@/tests/builders/dataDecoded'
import { multisigExecutionInfoBuilder } from '@/tests/builders/queuedTransaction'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { getFlowRows, getSummaryRows, getTypeRows, hasOwnSection } from './summary'
import {
  addressInfo,
  approveHashTxInfo,
  bridgeTxInfo,
  cancellationTxInfo,
  customTxInfo,
  drawerSource,
  execTransactionTxInfo,
  lifiSwapTxInfo,
  migrateTxDetails,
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
const creationTxInfo = { type: 'Creation', creator: addressInfo(), transactionHash: '0x' } as Transaction['txInfo']

const withThreshold = (txInfo: Transaction['txInfo'], confirmationsRequired: number): Transaction =>
  queuedTx(txInfo, { executionInfo: multisigExecutionInfoBuilder().with({ confirmationsRequired }).build() })

describe('getSummaryRows', () => {
  const chain = chainBuilder().with({ chainId: '1', chainName: 'Ethereum', chainLogoUri: 'eth.png' }).build()
  const summary = (txInfo: Transaction['txInfo'], overrides: Partial<Transaction> = {}) =>
    getSummaryRows(
      drawerSource(queuedTx(txInfo, overrides), { safeAddress: SAFE_ADDRESS, chain, chains: [chain] }),
      NATIVE,
      'Ops',
    )
  const labels = (rows: { label: string }[]) => rows.map(({ label }) => label)

  it('reads from this Safe, to the recipient, the amount, then the network, nonce and time of an outgoing transfer', () => {
    const rows = summary(transferTxInfo({ type: 'NATIVE_COIN', value: '1' }), {
      executionInfo: multisigExecutionInfoBuilder().with({ nonce: 7 }).build(),
    })

    expect(labels(rows)).toEqual(['From', 'To', 'Amount', 'Network', 'Nonce', 'Created'])
    expect(rows[0].value).toEqual({
      kind: 'party',
      party: expect.objectContaining({ address: SAFE_ADDRESS, name: 'Ops' }),
    })
    expect(rows[3].value).toEqual({ kind: 'network', name: 'Ethereum', logoUri: 'eth.png', tone: undefined })
    expect(rows[4].value).toEqual({ kind: 'text', text: '#7', tone: undefined })
  })

  it('reads from the sender, to this Safe, for an incoming transfer', () => {
    const rows = summary(transferTxInfo({ type: 'NATIVE_COIN', value: '1' }, 'INCOMING'))

    expect(labels(rows).slice(0, 2)).toEqual(['From', 'To'])
    expect(rows[1].value).toMatchObject({ party: { address: SAFE_ADDRESS } })
  })

  it.each([
    ['contract call', customTxInfo({ to: addressInfo('Uniswap') }), ['From', 'To']],
    ['vault deposit', vaultDepositTxInfo('Morpho'), ['From', 'To', 'Amount']],
    ['vault withdrawal', vaultRedeemTxInfo('Morpho'), ['From', 'To', 'Amount']],
    ['stake', stakingDepositTxInfo(2), ['From', 'Amount', 'Via', 'Validators']],
    ['claim', stakingWithdrawTxInfo(), ['To', 'Amount', 'Via']],
    ['batch', multiSendTxInfo(2), ['From']],
    ['settings change', settingsChangeTxInfo({ type: 'CHANGE_THRESHOLD', threshold: 2 }), ['Safe', 'Threshold']],
    ['swap', swapOrderTxInfo(), ['Safe', 'Sell', 'Buy']],
  ])('reads from, to, amount, then details for a %s', (_, txInfo, expected) => {
    expect(labels(summary(txInfo)).filter((label) => !['Network', 'Nonce', 'Created'].includes(label))).toEqual(
      expected,
    )
  })

  it('names this Safe To when funds come back from a vault', () => {
    expect(summary(vaultRedeemTxInfo('Morpho'))[1].value).toMatchObject({ party: { address: SAFE_ADDRESS } })
  })

  it('leaves the network to the From row of a bridge', () => {
    expect(labels(summary(bridgeTxInfo('10')))).not.toContain('Network')
  })

  it('leaves out the nonce when the transaction has none', () => {
    expect(
      labels(summary(transferTxInfo({ type: 'NATIVE_COIN', value: '1' }), { executionInfo: undefined })),
    ).not.toContain('Nonce')
  })

  it('shows the date the transaction was created and how long ago', () => {
    const rows = summary(transferTxInfo({ type: 'NATIVE_COIN', value: '1' }), {
      timestamp: Date.now() - 60 * 60 * 1000,
    })

    expect(rows.at(-1)).toEqual({
      label: 'Created',
      value: {
        kind: 'text',
        text: expect.stringMatching(/^\w{3} \d{1,2}, \d{4}, \d{1,2}:\d{2} [AP]M · about 1 hour ago$/),
        tone: undefined,
      },
    })
  })
})

describe('getFlowRows', () => {
  const chain = chainBuilder().with({ chainId: '1', chainName: 'Ethereum', chainLogoUri: 'eth.png' }).build()
  const flow = (txInfo: Transaction['txInfo']) =>
    getFlowRows(drawerSource(queuedTx(txInfo), { safeAddress: SAFE_ADDRESS, chain, chains: [chain] }))

  it('lists the exact sell amount and the minimum buy amount of a sell order', () => {
    expect(flow(swapOrderTxInfo({ kind: 'sell' }))).toEqual([
      { label: 'Sell', value: expect.objectContaining({ kind: 'token', amount: '1 WETH', detail: undefined }) },
      { label: 'Buy', value: expect.objectContaining({ kind: 'token', amount: '3,000 USDC', detail: 'minimum' }) },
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
    expect(flow(twapOrderTxInfo()).map(({ label }) => label)).toEqual(['Sell', 'Buy'])
  })

  it('lists the sell amount, the minimum buy amount and the recipient of a LI.FI swap', () => {
    expect(flow(lifiSwapTxInfo())).toEqual([
      { label: 'Sell', value: expect.objectContaining({ amount: '2 DAI', detail: undefined }) },
      { label: 'Buy', value: expect.objectContaining({ amount: '1.99 USDC', detail: 'minimum' }) },
      { id: 'to', label: 'Recipient', value: expect.objectContaining({ tag: undefined }) },
    ])
  })

  it('tags this Safe as the recipient of a LI.FI swap that pays it', () => {
    const txInfo = { ...lifiSwapTxInfo(), recipient: { value: SAFE_ADDRESS } }

    expect(flow(txInfo).at(-1)?.value).toMatchObject({ tag: 'This Safe' })
  })

  it('names the recipient of an order, which is this Safe when the receiver is unset', () => {
    const owner = randomAddress()
    const receiver = randomAddress()

    expect(flow(swapOrderTxInfo({ owner, receiver: null })).at(-1)?.value).toMatchObject({
      party: { address: owner },
      tag: 'This Safe',
    })
    expect(flow(swapOrderTxInfo({ owner, receiver })).at(-1)?.value).toMatchObject({
      party: { address: receiver },
      tag: undefined,
    })
  })

  it('names the source and destination networks of a bridge', () => {
    const optimism = chainBuilder().with({ chainId: '10', chainName: 'Optimism', chainLogoUri: 'op.png' }).build()
    const rows = getFlowRows(
      drawerSource(queuedTx(bridgeTxInfo('10')), { chain, chains: [chain, optimism], safeAddress: SAFE_ADDRESS }),
    )

    expect(rows).toEqual([
      { label: 'From', value: { kind: 'network', name: 'Ethereum', logoUri: 'eth.png', tone: undefined } },
      { id: 'to', label: 'To', value: { kind: 'network', name: 'Optimism', logoUri: 'op.png', tone: undefined } },
    ])
  })

  it('warns about a bridge to a network the app does not know', () => {
    expect(flow(bridgeTxInfo('999'))[1]).toEqual({
      id: 'to',
      label: 'To',
      value: { kind: 'network', name: 'Unknown network · 999', logoUri: undefined, tone: 'warning' },
    })
  })

  it.each([
    ['settings change', settingsChangeTxInfo({ type: 'CHANGE_THRESHOLD', threshold: 2 })],
    ['rejection', cancellationTxInfo()],
  ])('has no rows for a %s, which acts on this Safe', (_, txInfo) => {
    expect(flow(txInfo)).toEqual([])
  })

  it('names the contract a migration calls', () => {
    const txInfo = migrateTxInfo()

    expect(flow(txInfo)).toEqual([expect.objectContaining({ id: 'to', label: 'To' })])
  })

  it('names only the recipient of an outgoing transfer', () => {
    const txInfo = transferTxInfo({ type: 'NATIVE_COIN', value: '1' })

    expect(flow(txInfo)).toEqual([
      {
        id: 'to',
        label: 'To',
        value: { kind: 'party', party: expect.objectContaining({ address: txInfo.recipient.value }) },
      },
    ])
  })

  it('names only the sender of an incoming transfer', () => {
    const txInfo = transferTxInfo({ type: 'NATIVE_COIN', value: '1' }, 'INCOMING')

    expect(flow(txInfo)).toEqual([
      { label: 'From', value: { kind: 'party', party: expect.objectContaining({ address: txInfo.sender.value }) } },
    ])
  })

  it.each([
    ['stake', stakingDepositTxInfo(1)],
    ['withdraw request', stakingExitTxInfo(1)],
    ['claim', stakingWithdrawTxInfo()],
    ['batch', multiSendTxInfo(2)],
  ])('has no counterparty for a %s', (_, txInfo) => {
    expect(flow(txInfo)).toEqual([])
  })

  it('goes to the vault for a deposit', () => {
    const txInfo = vaultDepositTxInfo('Morpho')

    expect(flow(txInfo)).toEqual([
      {
        id: 'to',
        label: 'To',
        value: { kind: 'party', party: { address: txInfo.vaultInfo.address, name: 'Morpho', logoUri: undefined } },
      },
    ])
  })

  it('comes from the vault for a withdrawal', () => {
    const txInfo = vaultRedeemTxInfo('Morpho')

    expect(flow(txInfo)).toEqual([
      {
        label: 'From',
        value: { kind: 'party', party: { address: txInfo.vaultInfo.address, name: 'Morpho', logoUri: undefined } },
      },
    ])
  })

  it('names the called contract for a contract call', () => {
    const to = addressInfo('Uniswap')

    expect(flow(customTxInfo({ to }))).toEqual([
      {
        id: 'to',
        label: 'To',
        value: { kind: 'party', party: { address: to.value, name: 'Uniswap', logoUri: undefined } },
      },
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
        { label: 'Add', value: party(owner.value, 'Alice') },
        { label: 'Threshold', value: plain('2 → 3 signatures') },
      ])
    })

    it('names the removed signer and says the threshold is unchanged', () => {
      const owner = addressInfo('Bob')

      expect(settingsRows({ type: 'REMOVE_OWNER', owner, threshold: 2 }, 2)).toEqual([
        { label: 'Remove', value: party(owner.value, 'Bob') },
        { label: 'Threshold', value: plain('2 signatures (unchanged)') },
      ])
    })

    it('names both signers of a swap', () => {
      const oldOwner = addressInfo('Old')
      const newOwner = addressInfo('New')

      expect(settingsRows({ type: 'SWAP_OWNER', oldOwner, newOwner })).toEqual([
        { label: 'Remove', value: party(oldOwner.value, 'Old') },
        { label: 'Add', value: party(newOwner.value, 'New') },
      ])
    })

    it('shows the threshold change', () => {
      expect(settingsRows({ type: 'CHANGE_THRESHOLD', threshold: 1 }, 2)).toEqual([
        { label: 'Threshold', value: plain('2 → 1 signature') },
      ])
    })

    it('shows only the new threshold when the current one is unknown', () => {
      const tx = queuedTx(settingsChangeTxInfo({ type: 'CHANGE_THRESHOLD', threshold: 3 }), {
        executionInfo: { type: 'MODULE', address: addressInfo() },
      })

      expect(rows(tx)).toEqual([{ label: 'Threshold', value: plain('3 signatures') }])
    })

    it.each(['ENABLE_MODULE', 'DISABLE_MODULE'] as const)('names the module of %s', (type) => {
      const allowanceModule = addressInfo('Allowance')

      expect(settingsRows({ type, module: allowanceModule })).toEqual([
        { label: 'Module', value: party(allowanceModule.value, 'Allowance') },
      ])
    })

    it('names the guard', () => {
      const guard = addressInfo('Guard')

      expect(settingsRows({ type: 'SET_GUARD', guard })).toEqual([
        { label: 'Guard', value: party(guard.value, 'Guard') },
      ])
    })

    it('names the module guard', () => {
      const moduleGuard = addressInfo('ModGuard')

      expect(settingsRows({ type: 'SET_MODULE_GUARD', moduleGuard })).toEqual([
        { label: 'Module guard', value: party(moduleGuard.value, 'ModGuard') },
      ])
    })

    it('names the fallback handler', () => {
      const handler = addressInfo('Handler')

      expect(settingsRows({ type: 'SET_FALLBACK_HANDLER', handler })).toEqual([
        { label: 'Fallback handler', value: party(handler.value, 'Handler') },
      ])
    })

    it('names the new implementation', () => {
      const implementation = addressInfo('Safe 1.4.1')

      expect(settingsRows({ type: 'CHANGE_MASTER_COPY', implementation })).toEqual([
        { label: 'Implementation', value: party(implementation.value, 'Safe 1.4.1') },
      ])
    })

    it('names the guard a delete guard transaction removes', () => {
      const guard = addressInfo('Guard')

      expect(settingsRows({ type: 'DELETE_GUARD', guard })).toEqual([
        { label: 'Guard', value: party(guard.value, 'Guard') },
      ])
    })

    it('names the module guard a delete module guard transaction removes', () => {
      const moduleGuard = addressInfo('ModGuard')

      expect(settingsRows({ type: 'DELETE_MODULE_GUARD', moduleGuard })).toEqual([
        { label: 'Module guard', value: party(moduleGuard.value, 'ModGuard') },
      ])
    })

    it("says the guard is unavailable when the gateway doesn't send it", () => {
      expect(settingsRows({ type: 'DELETE_GUARD', guard: null })).toEqual([
        { label: 'Guard', value: { kind: 'unavailable' } },
      ])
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
  ] as const)('shows the amount of a %s transfer', (_, transfer) => {
    expect(rows(queuedTx(transferTxInfo(transfer as Parameters<typeof transferTxInfo>[0])))).toEqual([
      { id: 'amount', label: 'Amount', value: expect.objectContaining({ kind: 'token' }) },
    ])
  })

  it('names LI.FI for a LI.FI swap', () => {
    expect(rows(queuedTx(lifiSwapTxInfo()))).toEqual([{ label: 'Via', value: plain('LI.FI') }])
  })

  it('shows the amount, recipient and protocol of a bridge', () => {
    const txInfo = bridgeTxInfo('10')

    expect(rows(queuedTx(txInfo))).toEqual([
      { id: 'amount', label: 'Amount', value: expect.objectContaining({ kind: 'token', amount: '5 USDC' }) },
      { label: 'Recipient', value: party(txInfo.recipient.value) },
      { label: 'Via', value: plain('LI.FI') },
    ])
  })

  it('includes the fees in the amount a bridge sends, as its approval does', () => {
    const txInfo = {
      ...bridgeTxInfo('10'),
      fees: { tokenAddress: randomAddress(), integratorFee: '25000', lifiFee: '12500' },
    }

    expect(rows(queuedTx(txInfo))).toContainEqual({
      id: 'amount',
      label: 'Amount',
      value: expect.objectContaining({ kind: 'token', amount: '5.0375 USDC' }),
    })
  })

  it('shows the stake amount, Kiln and the validators', () => {
    expect(rows(queuedTx(stakingDepositTxInfo(2)))).toEqual([
      { id: 'amount', label: 'Amount', value: expect.objectContaining({ kind: 'token', amount: '64 ETH' }) },
      { label: 'Via', value: plain('Kiln') },
      { label: 'Validators', value: plain('2 validators') },
    ])
  })

  it('shows Kiln and the validators of a withdraw request', () => {
    expect(rows(queuedTx(stakingExitTxInfo(1)))).toEqual([
      { label: 'Via', value: plain('Kiln') },
      { label: 'Validators', value: plain('1 validator') },
    ])
  })

  it('shows the claimed amount and Kiln', () => {
    expect(rows(queuedTx(stakingWithdrawTxInfo()))).toEqual([
      { id: 'amount', label: 'Amount', value: expect.objectContaining({ kind: 'token', amount: '1 ETH' }) },
      { label: 'Via', value: plain('Kiln') },
    ])
  })

  it.each([
    ['deposit', vaultDepositTxInfo('Morpho')],
    ['withdrawal', vaultRedeemTxInfo('Morpho')],
  ])('shows the amount of a vault %s', (_, txInfo) => {
    expect(rows(queuedTx(txInfo))).toEqual([
      { id: 'amount', label: 'Amount', value: expect.objectContaining({ kind: 'token', amount: '2.5 USDC' }) },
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

    it('shows the hash approveHash approves: the title says the call and To the parent Safe', () => {
      const tx = queuedTx(approveHashTxInfo(addressInfo('Parent Safe')))

      expect(rows(tx, { details: approveDetails })).toEqual([{ label: 'Hash', value: { kind: 'mono', text: hash } }])
    })

    it('shows the approved hash as loading while the details load', () => {
      const tx = queuedTx(approveHashTxInfo())

      expect(rows(tx, { detailsLoading: true })).toEqual([{ label: 'Hash', value: { kind: 'loading' } }])
    })

    it('says the approved hash is unknown when the details cannot decode it', () => {
      const tx = queuedTx(approveHashTxInfo())

      expect(rows(tx, { details: undefined })).toEqual([
        { label: 'Hash', value: { kind: 'text', text: 'Unknown', tone: 'muted' } },
      ])
    })

    it('has no rows for an execTransaction, which the title and To say in full', () => {
      expect(rows(queuedTx(execTransactionTxInfo(addressInfo('Parent Safe'))))).toEqual([])
    })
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

  it('says what a migration does once the details show a migrateToL2 delegate call', () => {
    expect(rows(queuedTx(migrateTxInfo()), { details: migrateTxDetails() })).toEqual([
      expect.objectContaining({ label: 'Effect' }),
    ])
  })

  it('makes no claim about a call to the migration contract that is not a migrateToL2 delegate call', () => {
    expect(rows(queuedTx(migrateTxInfo()), { details: migrateTxDetails(0) })).toEqual([])
    expect(rows(queuedTx(migrateTxInfo()))).toEqual([])
  })
})

describe('hasOwnSection', () => {
  it.each([
    ['batch', multiSendTxInfo(2)],
    ['swap order', swapOrderTxInfo()],
    ['TWAP order', twapOrderTxInfo()],
    ['contract call', customTxInfo({ methodName: 'approve' })],
    ['migration, whose call the Safe level shows too', migrateTxInfo()],
  ])('is true for a %s', (_, txInfo) => {
    expect(hasOwnSection(queuedTx(txInfo), '1')).toBe(true)
  })

  it.each([
    ['rejection', cancellationTxInfo()],
    ['nested approveHash', approveHashTxInfo()],
    ['nested execTransaction', execTransactionTxInfo()],
    ['transfer', transferTxInfo({ type: 'NATIVE_COIN', value: '1' })],
    ['LI.FI swap', lifiSwapTxInfo()],
    ['settings change', settingsChangeTxInfo({ type: 'DELETE_GUARD', guard: null })],
  ])('is false for a %s', (_, txInfo) => {
    expect(hasOwnSection(queuedTx(txInfo), '1')).toBe(false)
  })
})
