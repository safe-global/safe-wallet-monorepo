import { useCallback, useEffect, useState } from 'react'
import { useAppSelector } from '@/src/store/hooks'
import { selectActiveChain } from '@/src/store/chains'
import { NOT_AN_ADDRESS, resolveScannedRecipient } from '../services/scannedRecipient'

interface ExternalRecipientParam {
  externalAddress: string | undefined
  error: string | undefined
  clearError: () => void
}

// Remembers a scanned or linked recipient as external so the screen can ask for confirmation.
export function useExternalRecipientParam(
  scannedAddress: string | undefined,
  scanNonce: string | undefined,
  onAccept: (address: string) => void,
): ExternalRecipientParam {
  const activeChain = useAppSelector(selectActiveChain)
  const [externalAddress, setExternalAddress] = useState<string>()
  const [error, setError] = useState<string>()
  const chainId = activeChain?.chainId
  const shortName = activeChain?.shortName
  const chainName = activeChain?.chainName

  useEffect(() => {
    if (!scannedAddress) {
      return
    }
    const chain = chainId && shortName && chainName ? { chainId, shortName, chainName } : undefined
    const recipient = resolveScannedRecipient(scannedAddress, chain) ?? NOT_AN_ADDRESS
    if (!recipient.ok) {
      setError(recipient.error)
      return
    }
    setError(undefined)
    setExternalAddress(recipient.address)
    onAccept(recipient.address)
  }, [scannedAddress, scanNonce, chainId, shortName, chainName, onAccept])

  const clearError = useCallback(() => setError(undefined), [])

  return { externalAddress, error, clearError }
}
