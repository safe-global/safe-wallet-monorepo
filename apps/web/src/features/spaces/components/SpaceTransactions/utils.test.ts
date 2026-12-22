import { faker } from '@faker-js/faker'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import type { ConflictHeaderQueuedItem } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { SpaceTransactionQueuedItem } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { TransactionInfo } from '@safe-global/store/gateway/types'
import { getSafeToL2MigrationDeployment } from '@safe-global/safe-deployments'
import { multisigExecutionInfoBuilder, multisigTransactionBuilder } from '@/tests/builders/queuedTransaction'
import {
  formatQueueAmount,
  getBlockedBy,
  getQueueAmount,
  getBlockedByHint,
  getCounterparty,
  getNextNonce,
  getNonceHint,
  getOrderClassLabel,
  getOrderLabel,
  getNextStatus,
  getQueueStatus,
  getQueueWarnings,
  getQueueTypeLabel,
  getRejectedNonces,
  getSafeBandDetails,
  getSectionRows,
  getSettingsSummary,
  getSignHint,
  getSignedOtherOptions,
  getTypeHint,
} from './utils'
import { orderAppData, swapOrderTxInfo, twapOrderTxInfo } from './QueueTxDrawer/utils/test-helpers'

const SAFE_TO_L2_MIGRATION = checksumAddress(getSafeToL2MigrationDeployment()!.defaultAddress)

const transactionItem = (
  nonce = faker.number.int({ max: 1000 }),
  conflictType: SpaceTransactionQueuedItem['conflictType'] = 'None',
): SpaceTransactionQueuedItem =>
  ({
    type: 'TRANSACTION',
    conflictType,
    transaction: {
      id: faker.string.uuid(),
      timestamp: faker.date.past().getTime(),
      executionInfo: { type: 'MULTISIG', nonce },
    },
  }) as SpaceTransactionQueuedItem

const conflictHeader = (nonce: number): ConflictHeaderQueuedItem => ({ type: 'CONFLICT_HEADER', nonce })

const multisigTx = (txStatus: Transaction['txStatus'], missingSigners: string[] = []): Transaction =>
  ({
    id: faker.string.uuid(),
    txStatus,
    executionInfo: {
      type: 'MULTISIG',
      nonce: faker.number.int({ max: 1000 }),
      missingSigners: missingSigners.map((value) => ({ value })),
    },
  }) as Transaction

describe('getSectionRows', () => {
  it('marks the transactions under the "Next" label and drops the labels', () => {
    const next = transactionItem(4)
    const queued = transactionItem(5)

    expect(
      getSectionRows([{ type: 'LABEL', label: 'Next' }, next, { type: 'LABEL', label: 'Queued' }, queued]),
    ).toEqual([
      { kind: 'transaction', item: next, isNext: true },
      { kind: 'transaction', item: queued, isNext: false },
    ])
  })

  it('puts a header row with the nonce and size before transactions that share a nonce, and numbers them', () => {
    const optionA = transactionItem(7, 'HasNext')
    const optionB = transactionItem(7, 'End')
    const rows = getSectionRows([{ type: 'LABEL', label: 'Next' }, conflictHeader(7), optionA, optionB])

    expect(rows[0]).toEqual({ kind: 'conflict', nonce: 7, size: 2 })
    expect(rows.slice(1).map((row) => (row.kind === 'transaction' ? row.conflict : undefined))).toEqual([
      { option: 1, size: 2 },
      { option: 2, size: 2 },
    ])
    expect(rows.slice(1).map((row) => (row.kind === 'transaction' ? row.item : undefined))).toEqual(
      expect.arrayContaining([optionA, optionB]),
    )
  })
})

describe('getNextStatus', () => {
  const nextRows = (size: number) =>
    getSectionRows([
      { type: 'LABEL', label: 'Next' },
      ...(size > 1 ? [conflictHeader(7)] : []),
      ...Array.from({ length: size }, () => transactionItem(7, size > 1 ? 'HasNext' : 'None')),
      { type: 'LABEL', label: 'Queued' },
      transactionItem(8),
    ])

  it('is execute when an option at the next nonce can execute, over one the user can sign', () => {
    const rows = nextRows(2)
    expect(getNextStatus(rows, [undefined, 'sign', 'execute', 'blocked'])).toBe('execute')
  })

  it('is sign when the user can sign the next nonce', () => {
    const rows = nextRows(1)
    expect(getNextStatus(rows, ['sign', 'blocked'])).toBe('sign')
  })

  it('is waiting when the next nonce waits on others', () => {
    const rows = nextRows(1)
    expect(getNextStatus(rows, ['waiting', 'blocked'])).toBe('waiting')
  })

  it('is undefined when no loaded row is next', () => {
    const rows = getSectionRows([{ type: 'LABEL', label: 'Queued' }, transactionItem(8)])
    expect(getNextStatus(rows, ['blocked'])).toBeUndefined()
  })
})

describe('getBlockedBy', () => {
  it.each([
    ['blocked', 4, 3, 3],
    ['waiting', 4, 3, 3],
    ['waiting', 3, 3, undefined],
    ['sign', 4, 3, undefined],
    ['execute', 3, 3, undefined],
    ['blocked', 4, undefined, undefined],
  ] as const)('a row to %s at #%s with #%s next waits on %s', (status, nonce, nextNonce, expected) => {
    expect(getBlockedBy(status, nonce, nextNonce)).toBe(expected)
  })
})

describe('getBlockedByHint', () => {
  it.each([
    ['execute', '#1234 is fully signed. Execute it first.'],
    ['sign', '#1234 needs your signature first.'],
    ['waiting', '#1234 is waiting on other signers.'],
  ] as const)('says what #n needs when it is to %s', (status, hint) => {
    expect(getBlockedByHint(1234, status)).toBe(hint)
  })
})

describe('getNonceHint', () => {
  it.each([
    ['execute', 5, 5, 'Ready to execute', 'Next in line. It can run now.'],
    ['sign', 5, 5, 'Ready to sign', 'Next in line. Needs your signature.'],
    ['sign', 7, 5, 'Ready to sign', 'You can sign now. It runs after #6.'],
    ['sign', 7, undefined, 'Ready to sign', 'Needs your signature.'],
    ['waiting', 5, 5, 'Signing', 'Next in line. Waiting on other signers.'],
    ['waiting', 7, 5, 'Blocked', "Blocked. It can't run until #5 executes."],
    ['blocked', 7, 5, 'Blocked', "Blocked. It can't run until #5 executes."],
    ['blocked', 7, undefined, 'Blocked', "Blocked. It can't run until the earlier nonces execute."],
  ] as const)('a %s row at #%s, next #%s, is "%s"', (status, nonce, nextNonce, state, hint) => {
    expect(getNonceHint(status, nonce, nextNonce)).toEqual({ state, hint })
  })
})

describe('getNextNonce', () => {
  it('returns the nonce of the first transaction under "Next"', () => {
    const rows = getSectionRows([{ type: 'LABEL', label: 'Next' }, transactionItem(12)])

    expect(getNextNonce(rows)).toBe(12)
  })

  it('returns undefined when no loaded transaction is next', () => {
    const rows = getSectionRows([{ type: 'LABEL', label: 'Queued' }, transactionItem(12)])

    expect(getNextNonce(rows)).toBeUndefined()
  })
})

describe('getCounterparty', () => {
  const party = () => ({ value: checksumAddress(faker.finance.ethereumAddress()), name: faker.person.fullName() })

  it('is the recipient of an outgoing transfer and the sender of an incoming one', () => {
    const sender = party()
    const recipient = party()
    const transfer = (direction: string) =>
      ({
        type: 'Transfer',
        direction,
        sender,
        recipient,
        transferInfo: { type: 'NATIVE_COIN', value: '1' },
      }) as TransactionInfo

    expect(getCounterparty(transfer('OUTGOING'))).toEqual({ join: 'to', party: recipient })
    expect(getCounterparty(transfer('INCOMING'))).toEqual({ join: 'from', party: sender })
  })

  it('is the contract a batch goes through, or the contract a call happens on', () => {
    const to = party()

    expect(getCounterparty({ type: 'Custom', methodName: 'multiSend', to } as TransactionInfo)).toEqual({
      join: 'via',
      party: to,
    })
    expect(getCounterparty({ type: 'Custom', methodName: 'approve', to } as TransactionInfo)).toEqual({
      join: 'on',
      party: to,
    })
  })

  it('names the protocol of a bridge or a swap, which the list response has no address for', () => {
    expect(getCounterparty({ type: 'SwapAndBridge' } as TransactionInfo)).toEqual({ join: 'via', protocol: 'LI.FI' })
    expect(getCounterparty({ type: 'Swap' } as TransactionInfo)).toEqual({ join: 'on', protocol: 'LI.FI' })
    expect(getCounterparty({ type: 'SwapOrder' } as TransactionInfo)).toEqual({ join: 'on', protocol: 'CoW Protocol' })
    expect(getCounterparty({ type: 'TwapOrder' } as TransactionInfo)).toEqual({ join: 'on', protocol: 'CoW Protocol' })
  })

  it('is the recipient of an ERC-20 or ERC-721 transfer, not the token contract', () => {
    const recipient = party()
    const tokenAddress = checksumAddress(faker.finance.ethereumAddress())
    const transfer = (transferInfo: object) =>
      ({ type: 'Transfer', direction: 'OUTGOING', sender: party(), recipient, transferInfo }) as TransactionInfo

    expect(getCounterparty(transfer({ type: 'ERC20', tokenAddress, value: '1' }))).toEqual({
      join: 'to',
      party: recipient,
    })
    expect(getCounterparty(transfer({ type: 'ERC721', tokenAddress, tokenId: '7' }))).toEqual({
      join: 'to',
      party: recipient,
    })
  })

  it('is the contract called, whether or not the gateway decoded the method', () => {
    const to = party()

    expect(getCounterparty({ type: 'Custom', methodName: null, to, dataSize: '68' } as TransactionInfo)).toEqual({
      join: 'on',
      party: to,
    })
  })

  it('is the parent Safe of a nested confirmation', () => {
    const parent = party()

    expect(
      getCounterparty({
        type: 'Custom',
        methodName: 'approveHash',
        to: parent,
        dataSize: '36',
        isCancellation: false,
      } as TransactionInfo),
    ).toEqual({ join: 'on', party: parent })
  })

  it('names Kiln for staking, which the list response has no address for', () => {
    expect(getCounterparty({ type: 'NativeStakingDeposit' } as TransactionInfo)).toEqual({
      join: 'via',
      protocol: 'Kiln',
    })
    expect(getCounterparty({ type: 'NativeStakingValidatorsExit' } as TransactionInfo)).toEqual({
      join: 'via',
      protocol: 'Kiln',
    })
    expect(getCounterparty({ type: 'NativeStakingWithdraw' } as TransactionInfo)).toEqual({
      join: 'via',
      protocol: 'Kiln',
    })
  })

  it('is the vault deposited to or redeemed from', () => {
    const vaultInfo = {
      address: checksumAddress(faker.finance.ethereumAddress()),
      name: 'Morpho USDC',
      logoUri: 'https://example.com/morpho.png',
      description: '',
    }
    const vault = { value: vaultInfo.address, name: vaultInfo.name, logoUri: vaultInfo.logoUri }

    expect(getCounterparty({ type: 'VaultDeposit', vaultInfo } as TransactionInfo)).toEqual({
      join: 'to',
      party: vault,
    })
    expect(getCounterparty({ type: 'VaultRedeem', vaultInfo } as TransactionInfo)).toEqual({
      join: 'from',
      party: vault,
    })
  })

  it('has no other party for a settings change, an on-chain rejection or a migration to L2', () => {
    expect(getCounterparty({ type: 'SettingsChange' } as TransactionInfo)).toBeUndefined()
    expect(
      getCounterparty({ type: 'Custom', isCancellation: true, to: party(), dataSize: '0' } as TransactionInfo),
    ).toBeUndefined()
    expect(
      getCounterparty({
        type: 'Custom',
        methodName: 'migrateL2Singleton',
        to: { value: SAFE_TO_L2_MIGRATION },
        dataSize: '4',
        isCancellation: false,
      } as TransactionInfo),
    ).toBeUndefined()
  })
})

describe('getQueueTypeLabel', () => {
  const to = { value: checksumAddress(faker.finance.ethereumAddress()), name: 'Uniswap Router' }
  const withInfo = (txInfo: Partial<Transaction['txInfo']>, extra: Partial<Transaction> = {}): Transaction =>
    ({ executionInfo: { type: 'MULTISIG' }, txInfo, ...extra }) as Transaction

  it('tags settings changes as Settings and contract calls as Contract', () => {
    expect(getQueueTypeLabel(withInfo({ type: 'SettingsChange' }))).toBe('Settings')
    expect(getQueueTypeLabel(withInfo({ type: 'Custom', methodName: 'swap', to, isCancellation: false }))).toBe(
      'Contract',
    )
  })

  it('tags an approveHash on a parent Safe as Nested', () => {
    expect(
      getQueueTypeLabel(
        withInfo({ type: 'Custom', methodName: 'approveHash', to, isCancellation: false, dataSize: '36' }),
      ),
    ).toBe('Nested')
  })

  it('tags a migration to L2 as Settings', () => {
    expect(
      getQueueTypeLabel(
        withInfo({ type: 'Custom', methodName: 'migrateL2Singleton', to: { value: SAFE_TO_L2_MIGRATION } }),
      ),
    ).toBe('Settings')
  })

  it('tags an execTransaction on a parent Safe as Nested, and an undecoded call as Contract', () => {
    expect(
      getQueueTypeLabel(withInfo({ type: 'Custom', methodName: 'execTransaction', to, isCancellation: false })),
    ).toBe('Nested')
    expect(
      getQueueTypeLabel(withInfo({ type: 'Custom', methodName: null, to, isCancellation: false, dataSize: '68' })),
    ).toBe('Contract')
  })

  it('keeps the shared type for module executions, swaps, bridges, staking and vaults', () => {
    expect(
      getQueueTypeLabel(
        withInfo(
          { type: 'Custom', methodName: 'swap', to, isCancellation: false },
          { executionInfo: { type: 'MODULE' } as Transaction['executionInfo'] },
        ),
      ),
    ).toBeUndefined()
    for (const type of [
      'SwapOrder',
      'TwapOrder',
      'Swap',
      'SwapAndBridge',
      'NativeStakingDeposit',
      'NativeStakingValidatorsExit',
      'NativeStakingWithdraw',
      'VaultDeposit',
      'VaultRedeem',
    ]) {
      expect(getQueueTypeLabel(withInfo({ type } as Partial<Transaction['txInfo']>))).toBeUndefined()
    }
  })

  it('keeps the shared type for batches, rejections, Safe App transactions and transfers', () => {
    expect(getQueueTypeLabel(withInfo({ type: 'Custom', methodName: 'multiSend', to, isCancellation: false }))).toBe(
      undefined,
    )
    expect(getQueueTypeLabel(withInfo({ type: 'Custom', to, isCancellation: true, dataSize: '0' }))).toBeUndefined()
    expect(
      getQueueTypeLabel(
        withInfo(
          { type: 'Custom', methodName: 'swap', to, isCancellation: false },
          { safeAppInfo: { id: 1, name: 'CoW Swap', url: 'https://swap.cow.fi' } },
        ),
      ),
    ).toBeUndefined()
    expect(getQueueTypeLabel(withInfo({ type: 'Transfer' }))).toBeUndefined()
  })
})

describe('getSettingsSummary', () => {
  const summary = (settingsInfo: object) =>
    getSettingsSummary({ type: 'SettingsChange', dataDecoded: { method: 'raw' }, settingsInfo } as never)
  const owner = { value: '0x1234567890123456789012345678901234567890' }

  it('describes the change with the address book name, or the short address', () => {
    expect(summary({ type: 'ADD_OWNER', owner: { ...owner, name: 'Priya' }, threshold: 2 })).toBe('Add signer Priya')
    expect(summary({ type: 'REMOVE_OWNER', owner, threshold: 1 })).toBe('Remove signer 0x1234...7890')
    expect(summary({ type: 'CHANGE_THRESHOLD', threshold: 3 })).toBe('Change threshold to 3')
    expect(summary({ type: 'ENABLE_MODULE', module: { ...owner, name: 'Zodiac Roles' } })).toBe(
      'Enable module Zodiac Roles',
    )
    expect(summary({ type: 'DELETE_GUARD' })).toBe('Remove guard')
  })

  it('describes every settings change the gateway decodes', () => {
    const named = (name: string) => ({ ...owner, name })

    expect(summary({ type: 'SWAP_OWNER', oldOwner: named('Ana'), newOwner: named('Ben') })).toBe(
      'Replace signer Ana with Ben',
    )
    expect(summary({ type: 'DISABLE_MODULE', module: named('Allowance') })).toBe('Disable module Allowance')
    expect(summary({ type: 'SET_GUARD', guard: named('Hypernative') })).toBe('Set guard Hypernative')
    expect(summary({ type: 'SET_MODULE_GUARD', moduleGuard: owner })).toBe('Set module guard 0x1234...7890')
    expect(summary({ type: 'DELETE_MODULE_GUARD' })).toBe('Remove module guard')
    expect(summary({ type: 'SET_FALLBACK_HANDLER', handler: named('CompatibilityFallbackHandler') })).toBe(
      'Set fallback handler CompatibilityFallbackHandler',
    )
    expect(summary({ type: 'CHANGE_MASTER_COPY', implementation: named('SafeL2 1.4.1') })).toBe(
      'Update Safe to SafeL2 1.4.1',
    )
  })

  it('falls back to the method name for a change it has no words for', () => {
    expect(summary(undefined as never)).toBe('raw')
  })
})

describe('getQueueStatus', () => {
  const wallet = checksumAddress(faker.finance.ethereumAddress())
  const signers = new Set([wallet.toLowerCase()])
  const noSigners = new Set<string>()

  it('is execute for the next transaction awaiting execution, blocked for a later one', () => {
    const tx = multisigTx('AWAITING_EXECUTION')

    expect(getQueueStatus(tx, true, signers)).toBe('execute')
    expect(getQueueStatus(tx, false, signers)).toBe('blocked')
  })

  it("is sign when one of the caller's wallets is a missing signer, whatever the address case", () => {
    expect(getQueueStatus(multisigTx('AWAITING_CONFIRMATIONS', [wallet]), true, signers)).toBe('sign')
    expect(getQueueStatus(multisigTx('AWAITING_CONFIRMATIONS', [wallet.toLowerCase()]), false, signers)).toBe('sign')
  })

  it("is waiting when none of the caller's wallets is a missing signer", () => {
    const otherSigner = checksumAddress(faker.finance.ethereumAddress())

    expect(getQueueStatus(multisigTx('AWAITING_CONFIRMATIONS', [otherSigner]), true, signers)).toBe('waiting')
    expect(getQueueStatus(multisigTx('AWAITING_CONFIRMATIONS', [wallet]), true, noSigners)).toBe('waiting')
  })
})

describe('getRejectedNonces', () => {
  const withTxInfo = (nonce: number, txInfo: Partial<Transaction['txInfo']>): SpaceTransactionQueuedItem => {
    const item = transactionItem(nonce)
    return { ...item, transaction: { ...item.transaction, txInfo: txInfo as Transaction['txInfo'] } }
  }

  it('collects the nonces held by an on-chain rejection', () => {
    const rows = getSectionRows([
      { type: 'LABEL', label: 'Next' },
      conflictHeader(3),
      withTxInfo(3, { type: 'Custom', isCancellation: false } as Partial<Transaction['txInfo']>),
      {
        ...withTxInfo(3, { type: 'Custom', isCancellation: true } as Partial<Transaction['txInfo']>),
        conflictType: 'End',
      },
      withTxInfo(4, { type: 'Custom', isCancellation: false } as Partial<Transaction['txInfo']>),
    ])

    expect(getRejectedNonces(rows)).toEqual(new Set([3]))
  })
})

describe('getTypeHint', () => {
  const approve: Transaction['txInfo'] = {
    type: 'Custom',
    methodName: 'approve',
    to: { value: checksumAddress(faker.finance.ethereumAddress()) },
    dataSize: '68',
    value: '0',
    isCancellation: false,
  }
  const custom = ({ txInfo, ...overrides }: { txInfo?: object; safeAppInfo?: Transaction['safeAppInfo'] } = {}) =>
    multisigTransactionBuilder()
      .with({ ...overrides, txInfo: txInfo ? (txInfo as Transaction['txInfo']) : approve, executionInfo: undefined })
      .build()

  it.each([
    [
      'an outgoing transfer',
      { txInfo: { type: 'Transfer', direction: 'OUTGOING' } },
      'Transfers tokens out of this Safe.',
    ],
    ['an incoming transfer', { txInfo: { type: 'Transfer', direction: 'INCOMING' } }, undefined],
    ['a swap order', { txInfo: { type: 'SwapOrder' } }, 'Trades one token for another through a swap protocol.'],
    ['a bridge', { txInfo: { type: 'SwapAndBridge' } }, 'Moves tokens from this network to another one.'],
    [
      'a batch',
      { txInfo: { type: 'Custom', methodName: 'multiSend', to: { value: '0x1' } } },
      'Runs several actions together in one transaction.',
    ],
    [
      'a rejection',
      { txInfo: { type: 'Custom', isCancellation: true, to: { value: '0x1' } } },
      'Cancels the proposal at this nonce by replacing it.',
    ],
    ['a stake', { txInfo: { type: 'NativeStakingDeposit' } }, 'Stakes ETH with Kiln, in 32 ETH validators.'],
    [
      'a withdraw request',
      { txInfo: { type: 'NativeStakingValidatorsExit' } },
      'Asks Kiln to exit validators, so their ETH can be claimed.',
    ],
    ['a claim', { txInfo: { type: 'NativeStakingWithdraw' } }, 'Claims ETH from validators that have exited.'],
    [
      'a settings change',
      { txInfo: { type: 'SettingsChange', dataDecoded: { method: 'x' } } },
      'Changes this Safe’s settings, such as its signers or threshold.',
    ],
    ['a contract call', {}, 'Calls a function on a smart contract.'],
    [
      'a nested approval',
      { txInfo: { type: 'Custom', methodName: 'approveHash', dataSize: '36', to: { value: '0x1' } } },
      'Approves a transaction on another Safe that this Safe co-owns.',
    ],
  ])('explains %s', (_, overrides, hint) => {
    expect(getTypeHint(custom(overrides))).toBe(hint)
  })

  it('names the Safe App a transaction was made in', () => {
    expect(getTypeHint(custom({ safeAppInfo: { id: 1, name: 'Transaction Builder', url: '' } }))).toBe(
      'Created in the Transaction Builder Safe App. Calls a function on a smart contract.',
    )
  })
})

describe('getQueueWarnings', () => {
  const SAFE = checksumAddress(faker.finance.ethereumAddress())
  const build = (txInfo: object) =>
    multisigTransactionBuilder()
      .with({
        txInfo: txInfo as Transaction['txInfo'],
        executionInfo: multisigExecutionInfoBuilder()
          .with({ nonce: 1, confirmationsRequired: 1, confirmationsSubmitted: 0 })
          .build(),
      })
      .build()
  const warn = (txInfo: object, flags: { expired?: boolean; unknownNetwork?: boolean } = {}) =>
    getQueueWarnings({
      tx: build(txInfo),
      safeAddress: SAFE,
      checksTokens: true,
      expired: !!flags.expired,
      unknownNetwork: !!flags.unknownNetwork,
    })
  const transfer = (recipient: string, imitation = false) => ({
    type: 'Transfer',
    direction: 'OUTGOING',
    sender: { value: SAFE },
    recipient: { value: recipient },
    transferInfo: { type: 'ERC20', tokenAddress: '0x1', value: '1', imitation, trusted: true },
  })

  it('has none for an ordinary transfer', () => {
    expect(warn(transfer(checksumAddress(faker.finance.ethereumAddress())))).toEqual([])
  })

  it('flags a transfer to the Safe itself', () => {
    expect(warn(transfer(SAFE))).toEqual(['Sends to this Safe'])
  })

  it('flags an imitation transfer', () => {
    expect(warn(transfer(checksumAddress(faker.finance.ethereumAddress()), true))).toEqual([
      'This may be a malicious transaction',
    ])
  })

  it('flags a module change as changing who controls funds', () => {
    expect(
      warn({
        type: 'SettingsChange',
        dataDecoded: { method: 'enableModule' },
        settingsInfo: { type: 'ENABLE_MODULE' },
      }),
    ).toEqual(['Changes who controls funds'])
  })

  it('lists an expired order and an unknown network the row found', () => {
    expect(warn({ type: 'SwapOrder' }, { expired: true })).toEqual(['Order expired'])
    expect(warn({ type: 'SwapAndBridge' }, { unknownNetwork: true })).toEqual(['Unknown network'])
  })
})

describe('getSignedOtherOptions', () => {
  const ME = checksumAddress(faker.finance.ethereumAddress())
  const OTHER = checksumAddress(faker.finance.ethereumAddress())
  const option = (missing: string[], conflictType: SpaceTransactionQueuedItem['conflictType']) => {
    const item = transactionItem(4, conflictType)
    item.transaction.executionInfo = {
      type: 'MULTISIG',
      nonce: 4,
      confirmationsRequired: 2,
      confirmationsSubmitted: 0,
      missingSigners: missing.map((value) => ({ value })),
    }
    return item
  }
  const signers = new Set([ME.toLowerCase()])

  it('finds the option the user can sign after signing another one at the nonce', () => {
    const signedByMe = option([OTHER], 'HasNext')
    const unsigned = option([ME, OTHER], 'End')
    const rows = getSectionRows([conflictHeader(4), signedByMe, unsigned])

    expect(getSignedOtherOptions(rows, signers)).toEqual(new Set([unsigned.transaction.id]))
  })

  it('finds none while the user has signed no option', () => {
    const rows = getSectionRows([conflictHeader(4), option([ME, OTHER], 'HasNext'), option([ME, OTHER], 'End')])

    expect(getSignedOtherOptions(rows, signers).size).toBe(0)
  })

  it('cannot tell from an option no longer awaiting signatures', () => {
    const rows = getSectionRows([conflictHeader(4), option([], 'HasNext'), option([ME, OTHER], 'End')])

    expect(getSignedOtherOptions(rows, signers).size).toBe(0)
  })
})

describe('getSignHint', () => {
  const tx = (submitted: number, required = 2, nonce = 5) =>
    ({
      executionInfo: { type: 'MULTISIG', nonce, confirmationsRequired: required, confirmationsSubmitted: submitted },
    }) as Transaction

  it('says the last signature can be executed right after on the next nonce', () => {
    expect(getSignHint({ tx: tx(1), status: 'sign', nextNonce: 5 })).toBe(
      'Yours is the last signature. You can execute right after.',
    )
  })

  it('has no hint for the last signature behind the next nonce, or for an earlier one', () => {
    expect(getSignHint({ tx: tx(1), status: 'sign', nextNonce: 4 })).toBeUndefined()
    expect(getSignHint({ tx: tx(0, 3), status: 'sign', nextNonce: 5 })).toBeUndefined()
  })

  it('says only one option can execute when the user signed another', () => {
    expect(getSignHint({ tx: tx(1), status: 'sign', nextNonce: 5, signedOther: true })).toBe(
      'You signed another option at #5. Only one can execute.',
    )
  })

  it('has no hint when the user cannot sign', () => {
    expect(getSignHint({ tx: tx(1), status: 'waiting', nextNonce: 5 })).toBeUndefined()
  })
})

describe('getSafeBandDetails', () => {
  it('lists one network plainly', () => {
    expect(getSafeBandDetails([{ chainName: 'Ethereum', nextNonce: 12, threshold: 2, owners: 3 }], ['Ledger'])).toEqual(
      [
        { label: 'Network', value: 'Ethereum' },
        { label: 'Threshold', value: '2 of 3 signers' },
        { label: 'Next nonce', value: [{ text: '#12', mono: true }] },
        { label: 'You sign with', value: 'Ledger' },
      ],
    )
  })

  it('says a shared threshold once and names the network of values that differ', () => {
    expect(
      getSafeBandDetails(
        [
          { chainName: 'Ethereum', nextNonce: 12, threshold: 2, owners: 3 },
          { chainName: 'Base', nextNonce: 4, threshold: 2, owners: 3 },
        ],
        [],
      ),
    ).toEqual([
      { label: 'Networks', value: 'Ethereum, Base' },
      { label: 'Threshold', value: '2 of 3 signers' },
      {
        label: 'Next nonce',
        value: [
          { text: '#12', mono: true },
          { text: ' on Ethereum' },
          { text: ', ' },
          { text: '#4', mono: true },
          { text: ' on Base' },
        ],
      },
    ])
  })

  it('names the network of each threshold when they differ', () => {
    expect(
      getSafeBandDetails(
        [
          { chainName: 'Ethereum', threshold: 2, owners: 3 },
          { chainName: 'Base', threshold: 1, owners: 2 },
        ],
        [],
      )[1],
    ).toEqual({ label: 'Threshold', value: '2 of 3 signers on Ethereum, 1 of 2 signers on Base' })
  })

  it('leaves out what is not loaded', () => {
    expect(getSafeBandDetails([{ chainName: 'Ethereum' }], [])).toEqual([{ label: 'Network', value: 'Ethereum' }])
  })
})

describe('getQueueAmount and formatQueueAmount', () => {
  const native = { decimals: 18, symbol: 'ETH', logoUri: 'eth.png' }

  it('formats a native transfer with the chain currency', () => {
    const amount = getQueueAmount(
      {
        type: 'Transfer',
        direction: 'OUTGOING',
        transferInfo: { type: 'NATIVE_COIN', value: '1500000000000000000' },
      } as TransactionInfo,
      native,
    )

    expect(amount).toEqual({ value: '1500000000000000000', decimals: 18, symbol: 'ETH', logoUri: 'eth.png' })
    expect(formatQueueAmount(amount!)).toBe('1.5 ETH')
  })

  it('names an NFT in full, and cuts it short only on the row', () => {
    const amount = getQueueAmount({
      type: 'Transfer',
      direction: 'OUTGOING',
      transferInfo: { type: 'ERC721', tokenSymbol: 'CryptoPunksCollection', tokenId: '42' },
    } as TransactionInfo)!

    expect(formatQueueAmount(amount)).toBe('1 CryptoPunksCollection #42')
    expect(amount.rowSymbol!.length).toBeLessThan(amount.symbol!.length)
  })

  it('has none for a type without an amount', () => {
    expect(
      getQueueAmount({ type: 'Custom', methodName: 'approve', to: { value: '0x1' } } as TransactionInfo),
    ).toBeUndefined()
  })
})

describe('order labels', () => {
  it.each([
    [swapOrderTxInfo({ fullAppData: orderAppData('market'), kind: 'sell' }), 'Market sell order', 'Market order'],
    [swapOrderTxInfo({ fullAppData: orderAppData('limit'), kind: 'buy' }), 'Limit buy order', 'Limit order'],
    [
      swapOrderTxInfo({ fullAppData: orderAppData('liquidity'), kind: 'sell' }),
      'Liquidity sell order',
      'Liquidity order',
    ],
    [twapOrderTxInfo({ kind: 'sell' }), 'TWAP sell order', 'TWAP order'],
    [swapOrderTxInfo({ fullAppData: orderAppData('market'), kind: 'unknown' }), 'Market order', 'Market order'],
    [swapOrderTxInfo({ fullAppData: orderAppData('somethingNew'), kind: 'buy' }), 'Buy order', undefined],
  ])('names the order and its class', (info, label, classLabel) => {
    expect(getOrderLabel(info)).toBe(label)
    expect(getOrderClassLabel(info)).toBe(classLabel)
  })

  it('reads the class from the app data, not the API class, which calls swaps limit orders', () => {
    expect(
      getOrderLabel(swapOrderTxInfo({ orderClass: 'limit', fullAppData: orderAppData('market'), kind: 'sell' })),
    ).toBe('Market sell order')
  })

  it('treats an order without app data as a market order, like the Safe level', () => {
    expect(getOrderLabel(swapOrderTxInfo({ orderClass: 'limit', fullAppData: null, kind: 'sell' }))).toBe(
      'Market sell order',
    )
  })
})
