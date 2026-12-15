import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  const settledScan = useRef<string | undefined>(undefined)
  const scan = scannedAddress && `${scanNonce}:${scannedAddress}`
  const chainId = activeChain?.chainId
  const shortName = activeChain?.shortName
  const chainName = activeChain?.chainName
  const chain = useMemo(
    () => (chainId && shortName && chainName ? { chainId, shortName, chainName } : undefined),
    [chainId, shortName, chainName],
  )

  useEffect(() => {
    if (!scannedAddress || !chain || settledScan.current === scan) {
      return
    }
    const recipient = resolveScannedRecipient(scannedAddress, chain) ?? NOT_AN_ADDRESS
    if (!recipient.ok) {
      setError(recipient.error)
      return
    }
    settledScan.current = scan
    setError(undefined)
    setExternalAddress(recipient.address)
    onAccept(recipient.address)
  }, [scan, scannedAddress, chain, onAccept])

  const clearError = useCallback(() => {
    settledScan.current = scan
    setError(undefined)
  }, [scan])

  return { externalAddress, error, clearError }
}
