import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import {
  INVALID_ADDRESS_MESSAGE,
  resolveScannedAddress,
  type ScannedAddress,
} from '@/src/components/Camera/scannedAddress'

type ActiveChain = Pick<Chain, 'chainId' | 'shortName' | 'chainName'>

export type ScannedRecipient = { ok: true; address: string } | { ok: false; error: string }

export const NOT_AN_ADDRESS: ScannedRecipient = { ok: false, error: INVALID_ADDRESS_MESSAGE }

const isOnActiveChain = ({ prefix, chainId }: ScannedAddress, activeChain: ActiveChain | null | undefined): boolean => {
  if (!prefix && !chainId) {
    return true
  }
  if (!activeChain) {
    return false
  }
  return chainId ? chainId === activeChain.chainId : prefix === activeChain.shortName
}

const wrongNetworkMessage = ({ prefix, chainId }: ScannedAddress, activeChain: ActiveChain | null | undefined) => {
  const scannedNetwork = prefix ?? `chain ID ${chainId}`
  const activeNetwork = activeChain?.chainName ?? 'a network that could not be loaded'
  return `This address is for another network (${scannedNetwork}). Your Safe is on ${activeNetwork}.`
}

// Returns null when the value is not an address at all, so each caller can show its own fallback.
export const resolveScannedRecipient = (
  raw: string,
  activeChain: ActiveChain | null | undefined,
): ScannedRecipient | null => {
  const scanned = resolveScannedAddress(raw)
  if (!scanned) {
    return null
  }
  if (!isOnActiveChain(scanned, activeChain)) {
    return { ok: false, error: wrongNetworkMessage(scanned, activeChain) }
  }
  return { ok: true, address: scanned.address }
}
