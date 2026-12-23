import { faker } from '@faker-js/faker'
import type {
  AddressInfo,
  CustomTransactionInfo,
  MultisigExecutionDetails,
  TransactionDetails,
} from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'

/**
 * Generates a mock transaction signature (hex-encoded)
 * Format: 0x + 130 hex characters (65 bytes: r + s + v)
 */
export function generateTransactionSignature(): string {
  return `0x${faker.string.hexadecimal({ length: 130, prefix: '' })}`
}

/**
 * Generates a mock Safe transaction hash
 * Format: 0x + 64 hex characters (32 bytes)
 */
export function generateSafeTxHash(): string {
  return `0x${faker.string.hexadecimal({ length: 64, prefix: '' })}`
}

/**
 * Generates a mock Ethereum address
 * Format: 0x + 40 hex characters (20 bytes)
 */
export function generateAddress(): string {
  return faker.finance.ethereumAddress()
}

/**
 * Generates a mock transaction ID (UUID format)
 */
export function generateTxId(): string {
  return faker.string.uuid()
}

/**
 * Generates a complete mock transaction context for testing
 */
export function generateMockTransaction() {
  return {
    txId: generateTxId(),
    safeTxHash: generateSafeTxHash(),
    to: generateAddress(),
    value: faker.number.bigInt({ min: 0n, max: 1000000000000000000n }).toString(),
    data: `0x${faker.string.hexadecimal({ length: 64, prefix: '' })}`,
    operation: 0 as const,
    gasToken: generateAddress(),
    safeTxGas: faker.number.int({ min: 21000, max: 500000 }).toString(),
    baseGas: faker.number.int({ min: 21000, max: 100000 }).toString(),
    gasPrice: faker.number.bigInt({ min: 1000000000n, max: 100000000000n }).toString(),
    refundReceiver: generateAddress(),
    nonce: faker.number.int({ min: 0, max: 1000 }),
    submissionDate: faker.date.recent().toISOString(),
  }
}

/**
 * Generates a mock signer for testing
 */
export function generateMockSigner(type: 'seed' | 'private_key' | 'ledger' = 'seed') {
  const signer = {
    type,
    value: generateAddress(),
  }

  if (type === 'ledger') {
    return {
      ...signer,
      derivationPath: `m/44'/60'/0'/0/${faker.number.int({ min: 0, max: 10 })}`,
    }
  }

  return signer
}

export function generateMultisigTxId(safeAddress: string, safeTxHash: string): string {
  return `multisig_${safeAddress}_${safeTxHash}`
}

const generateAddressInfo = (value: string = faker.finance.ethereumAddress()): AddressInfo => ({
  value,
  name: null,
  logoUri: null,
})

export function generateMultisigTxDetails({
  safeAddress,
  safeTxHash,
}: {
  safeAddress: string
  safeTxHash: string
}): TransactionDetails {
  const txInfo: CustomTransactionInfo = {
    type: 'Custom',
    to: generateAddressInfo(),
    dataSize: '0',
    value: '0',
    isCancellation: false,
  }
  const detailedExecutionInfo: MultisigExecutionDetails = {
    type: 'MULTISIG',
    submittedAt: faker.date.past().getTime(),
    nonce: faker.number.int({ min: 0, max: 100 }),
    safeTxGas: '0',
    baseGas: '0',
    gasPrice: '0',
    gasToken: ZERO_ADDRESS,
    fee: '0',
    payment: '0',
    refundReceiver: generateAddressInfo(ZERO_ADDRESS),
    safeTxHash,
    signers: [generateAddressInfo(), generateAddressInfo()],
    confirmationsRequired: 2,
    confirmations: [],
    rejectors: [],
    trusted: true,
  }

  return {
    safeAddress,
    txId: generateMultisigTxId(safeAddress, safeTxHash),
    txStatus: 'AWAITING_CONFIRMATIONS',
    txInfo,
    detailedExecutionInfo,
  }
}
