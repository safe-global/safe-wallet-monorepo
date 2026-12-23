import { faker } from '@faker-js/faker'
import { ZeroAddress } from 'ethers'
import { getSafeToL2MigrationDeployment } from '@safe-global/safe-deployments'
import { checksumAddress } from '@safe-global/utils/utils/addresses'
import { Safe__factory, Safe_to_l2_migration__factory } from '@safe-global/utils/types/contracts'
import type {
  AddressInfo,
  BridgeAndSwapTransactionInfo,
  CustomTransactionInfo,
  NativeStakingDepositTransactionInfo,
  NativeStakingValidatorsExitTransactionInfo,
  NativeStakingWithdrawTransactionInfo,
  SettingsChangeTransaction,
  SwapOrderTransactionInfo,
  SwapTransactionInfo,
  TokenInfo,
  Transaction,
  TransferTransactionInfo,
  TwapOrderTransactionInfo,
  VaultDepositTransactionInfo,
  VaultRedeemTransactionInfo,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { erc20TokenBuilder } from '@/tests/builders/balances'
import { multisigExecutionInfoBuilder, multisigTransactionBuilder } from '@/tests/builders/queuedTransaction'
import { transactionDataBuilder, transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import type { DrawerTxSource, NativeCurrency, QueueTxEntry } from '../types'

export const NATIVE: NativeCurrency = { decimals: 18, symbol: 'ETH', logoUri: faker.image.url() }

export const ONE_ETH = '1000000000000000000'

export const randomAddress = (): string => checksumAddress(faker.finance.ethereumAddress())

export const addressInfo = (name?: string): AddressInfo => ({ value: randomAddress(), name, logoUri: undefined })

export const tokenInfo = (overrides: Partial<TokenInfo> = {}): TokenInfo => {
  const { address, logoUri, name, symbol } = erc20TokenBuilder().build()
  return { address, decimals: 18, logoUri, name, symbol, trusted: true, ...overrides }
}

export const transferTxInfo = (
  transferInfo: TransferTransactionInfo['transferInfo'],
  direction: TransferTransactionInfo['direction'] = 'OUTGOING',
): TransferTransactionInfo => ({
  type: 'Transfer',
  sender: addressInfo(),
  recipient: addressInfo(),
  direction,
  transferInfo,
})

export const settingsChangeTxInfo = (
  settingsInfo: SettingsChangeTransaction['settingsInfo'],
  overrides: Partial<SettingsChangeTransaction> = {},
): SettingsChangeTransaction => ({
  type: 'SettingsChange',
  dataDecoded: { method: faker.word.sample() },
  settingsInfo,
  ...overrides,
})

export const customTxInfo = (overrides: Partial<CustomTransactionInfo> = {}): CustomTransactionInfo => ({
  type: 'Custom',
  to: addressInfo(),
  dataSize: '68',
  value: '0',
  isCancellation: false,
  methodName: null,
  ...overrides,
})

export const cancellationTxInfo = (): CustomTransactionInfo =>
  customTxInfo({ isCancellation: true, dataSize: '0', methodName: null })

export const approveHashTxInfo = (to: AddressInfo = addressInfo()): CustomTransactionInfo =>
  customTxInfo({ to, methodName: 'approveHash', dataSize: '36' })

export const execTransactionTxInfo = (to: AddressInfo = addressInfo()): CustomTransactionInfo =>
  customTxInfo({ to, methodName: 'execTransaction' })

const safeInterface = Safe__factory.createInterface()

export const approveHashHexData = (hash: string = faker.string.hexadecimal({ length: 64 })): string =>
  safeInterface.encodeFunctionData('approveHash', [hash])

export const execTransactionHexData = (): string =>
  safeInterface.encodeFunctionData('execTransaction', [
    randomAddress(),
    0,
    '0x',
    0,
    0,
    0,
    0,
    ZeroAddress,
    ZeroAddress,
    '0x',
  ])

export const detailsWithHexData = (hexData: string, txId?: string) =>
  transactionDetailsBuilder()
    .with({ ...(txId && { txId }), txData: transactionDataBuilder().with({ hexData }).build() })
    .build()

export const migrateTxInfo = (): CustomTransactionInfo =>
  customTxInfo({ to: { value: checksumAddress(getSafeToL2MigrationDeployment()!.defaultAddress) } })

export const migrateTxDetails = (operation: 0 | 1 = 1) => {
  const to = migrateTxInfo().to
  const hexData = Safe_to_l2_migration__factory.createInterface().encodeFunctionData('migrateToL2', [randomAddress()])
  return transactionDetailsBuilder()
    .with({ txData: transactionDataBuilder().with({ to, hexData, operation }).build() })
    .build()
}

export const orderAppData = (orderClass: string) => ({ metadata: { orderClass: { orderClass } } })

export const swapOrderTxInfo = (overrides: Partial<SwapOrderTransactionInfo> = {}): SwapOrderTransactionInfo =>
  ({
    type: 'SwapOrder',
    uid: faker.string.hexadecimal({ length: 112 }),
    status: 'open',
    kind: 'sell',
    orderClass: 'market',
    explorerUrl: faker.internet.url(),
    validUntil: Math.floor(faker.date.future().getTime() / 1000),
    sellAmount: ONE_ETH,
    buyAmount: '3000000000',
    sellToken: tokenInfo({ symbol: 'WETH', decimals: 18 }),
    buyToken: tokenInfo({ symbol: 'USDC', decimals: 6 }),
    executedFeeToken: tokenInfo({ symbol: 'USDC', decimals: 6 }),
    ...overrides,
  }) as SwapOrderTransactionInfo

export const twapOrderTxInfo = (overrides: Partial<TwapOrderTransactionInfo> = {}): TwapOrderTransactionInfo =>
  ({
    type: 'TwapOrder',
    status: 'open',
    kind: 'sell',
    validUntil: Math.floor(faker.date.future().getTime() / 1000),
    sellAmount: ONE_ETH,
    buyAmount: '3000000000',
    sellToken: tokenInfo({ symbol: 'WETH', decimals: 18 }),
    buyToken: tokenInfo({ symbol: 'USDC', decimals: 6 }),
    numberOfParts: '4',
    executedFeeToken: tokenInfo({ symbol: 'USDC', decimals: 6 }),
    ...overrides,
  }) as TwapOrderTransactionInfo

export const lifiSwapTxInfo = (): SwapTransactionInfo => ({
  type: 'Swap',
  recipient: addressInfo(),
  fees: null,
  fromToken: tokenInfo({ symbol: 'DAI', decimals: 18 }),
  fromAmount: '2000000000000000000',
  toToken: tokenInfo({ symbol: 'USDC', decimals: 6 }),
  toAmount: '1990000',
  lifiExplorerUrl: null,
})

export const bridgeTxInfo = (toChain: string): BridgeAndSwapTransactionInfo => ({
  type: 'SwapAndBridge',
  fromToken: tokenInfo({ symbol: 'USDC', decimals: 6 }),
  recipient: addressInfo(),
  explorerUrl: null,
  status: 'AWAITING_EXECUTION',
  substatus: 'AWAITING_EXECUTION',
  fees: null,
  fromAmount: '5000000',
  toChain,
  toToken: null,
  toAmount: null,
})

export const stakingDepositTxInfo = (numValidators: number): NativeStakingDepositTransactionInfo =>
  ({
    type: 'NativeStakingDeposit',
    value: (32n * BigInt(numValidators) * 10n ** 18n).toString(),
    numValidators,
    tokenInfo: tokenInfo({ symbol: 'ETH', decimals: 18 }),
  }) as NativeStakingDepositTransactionInfo

export const stakingExitTxInfo = (numValidators: number): NativeStakingValidatorsExitTransactionInfo =>
  ({
    type: 'NativeStakingValidatorsExit',
    value: '0',
    numValidators,
    tokenInfo: tokenInfo({ symbol: 'ETH', decimals: 18 }),
    validators: [],
  }) as unknown as NativeStakingValidatorsExitTransactionInfo

export const stakingWithdrawTxInfo = (): NativeStakingWithdrawTransactionInfo => ({
  type: 'NativeStakingWithdraw',
  value: ONE_ETH,
  tokenInfo: tokenInfo({ symbol: 'ETH', decimals: 18 }),
  validators: [],
})

const vaultFields = (vaultName: string) => ({
  value: '2500000',
  tokenInfo: tokenInfo({ symbol: 'USDC', decimals: 6 }),
  vaultInfo: { address: randomAddress(), name: vaultName, description: '', logoUri: faker.image.url() },
})

export const vaultDepositTxInfo = (vaultName: string): VaultDepositTransactionInfo =>
  ({ type: 'VaultDeposit', ...vaultFields(vaultName) }) as VaultDepositTransactionInfo

export const vaultRedeemTxInfo = (vaultName: string): VaultRedeemTransactionInfo =>
  ({ type: 'VaultRedeem', ...vaultFields(vaultName) }) as VaultRedeemTransactionInfo

export const queuedTx = (txInfo: Transaction['txInfo'], overrides: Partial<Transaction> = {}): Transaction =>
  multisigTransactionBuilder()
    .with({ txInfo, ...overrides })
    .build()

export const txAtNonce = (nonce: number, overrides: Partial<Transaction> = {}): Transaction =>
  multisigTransactionBuilder()
    .with({ executionInfo: multisigExecutionInfoBuilder().with({ nonce }).build(), ...overrides })
    .build()

export const drawerSource = (tx: Transaction, overrides: Partial<DrawerTxSource> = {}): DrawerTxSource => ({
  tx,
  detailsLoading: false,
  safeAddress: randomAddress(),
  chainId: '1',
  chains: [],
  ...overrides,
})

export const queueTxEntry = (tx: Transaction, overrides: Partial<QueueTxEntry> = {}): QueueTxEntry => ({
  kind: 'transaction',
  key: faker.string.uuid(),
  scopeKey: 'scope',
  safeAddress: randomAddress(),
  chainId: '1',
  item: { type: 'TRANSACTION', transaction: tx, conflictType: 'None', note: null },
  status: 'waiting',
  canReject: true,
  ...overrides,
})
