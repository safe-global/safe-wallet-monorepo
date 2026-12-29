import { isHexString } from 'ethers'

const HASH_BYTES = 32
const GATEWAY_TX_ID = /^(multisig|module|transfer)_0x[\da-f]{40}_[\da-z,]+$/i
const FIAT_CODE = /^[a-z]+$/i

export const isSafeTxHash = (value: unknown): value is string => isHexString(value, HASH_BYTES)

export const isMessageHash = (value: unknown): value is string => isHexString(value, HASH_BYTES)

/** The gateway's `txId`: `<type>_<Safe address>_<id>`. The id of a transfer can hold commas. */
export const isGatewayTxId = (value: unknown): value is string => typeof value === 'string' && GATEWAY_TX_ID.test(value)

export const isFiatCode = (value: unknown): value is string => typeof value === 'string' && FIAT_CODE.test(value)
