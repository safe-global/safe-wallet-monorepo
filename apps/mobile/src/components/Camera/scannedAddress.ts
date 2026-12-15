import { checksumAddress, parsePrefixedAddress } from '@safe-global/utils/utils/addresses'
import { isValidAddress } from '@safe-global/utils/utils/validation'

export type ScannedAddress = { address: string; prefix?: string; chainId?: string }

// Shared error copy for the address-only scanners (Send, import-account). The WalletConnect scanner
// uses its own "Unrecognised QR code" message since it also accepts wc: URIs.
export const INVALID_ADDRESS_MESSAGE = 'Not a valid address'

// EIP-681 plain address form only; function calls (`/transfer?…`) and parameters are not recognised.
const EIP681_ADDRESS = /^ethereum:(?:pay-)?(0x[0-9a-f]{40})(?:@(\d+))?$/i

const resolveEip681Address = (raw: string): ScannedAddress | null => {
  const match = raw.match(EIP681_ADDRESS)
  if (!match) {
    return null
  }
  const [, rawAddress, chainId] = match
  const address = checksumAddress(rawAddress)
  return isValidAddress(address) ? { address, chainId } : null
}

// Recognises a scanned QR value as an Ethereum address: bare, EIP-3770 `shortName:`-prefixed, or an
// EIP-681 `ethereum:` URI with an optional `@chainId`. Returns null for anything else — WalletConnect
// URIs, URLs, junk — so callers can fall back to their own handling. Single source of truth for what
// counts as a scannable address across every QR scanner.
export const resolveScannedAddress = (raw: string): ScannedAddress | null => {
  const eip681 = resolveEip681Address(raw)
  if (eip681) {
    return eip681
  }
  const { address, prefix } = parsePrefixedAddress(raw)
  return isValidAddress(address) ? { address, prefix } : null
}
