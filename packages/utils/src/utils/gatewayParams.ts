import { isHexString } from 'ethers'

const SAFE_TX_HASH_BYTES = 32
const MULTISIG_TX_ID = /^multisig_0x[\da-fA-F]{40}_0x[\da-fA-F]{64}$/
const FIAT_CODE = /^[a-z]+$/i

export const isSafeTxHash = (value: unknown): value is string => isHexString(value, SAFE_TX_HASH_BYTES)

/** The gateway's `txId` of a Safe transaction: `multisig_<Safe address>_<safeTxHash>`. */
export const isMultisigTxId = (value: unknown): value is string =>
  typeof value === 'string' && MULTISIG_TX_ID.test(value)

export const isFiatCode = (value: unknown): value is string => typeof value === 'string' && FIAT_CODE.test(value)
