import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useFocusEffect } from 'expo-router'
import type { Code } from 'react-native-vision-camera'
import { isPairingUri } from '@safe-global/utils/features/walletconnect/utils'
import { useCameraPermissionFlow } from '@/src/components/Camera'
import { getWalletKit } from '../walletKit'
import { getPairErrorMessage, logWalletKitError } from '../utils/errors'
import { PAIR_TIMEOUT_MESSAGE, PAIR_TIMEOUT_MS } from '../utils/constants'

const UNRECOGNISED_MESSAGE = 'Unrecognised QR code'

export type ScanStatus = 'scanning' | 'connecting' | 'error'

// `handled`: an address was recognised and routed away; `error`: recognised but rejected, shown on the lens.
export type AddressScanOutcome = { handled: true } | { handled: false; error?: string }

export const useWalletConnectScan = ({
  isActive = true,
  onAddressScanned,
}: {
  isActive?: boolean
  // Handles a scanned non-WalletConnect code (e.g. an Ethereum address routed into the Send flow).
  onAddressScanned?: (raw: string) => AddressScanOutcome
} = {}) => {
  const router = useRouter()
  const { permission, requestPermission, openSettings } = useCameraPermissionFlow()
  const [status, setStatus] = useState<ScanStatus>('scanning')
  const [errorMessage, setErrorMessage] = useState('')
  const [isCameraActive, setIsCameraActive] = useState(false)

  // Mirror `status` in a ref so the focus effect can read the latest value WITHOUT
  // listing `status` in its deps (which would re-run the effect and clear the live timer).
  const statusRef = useRef(status)
  statusRef.current = status

  // Read in the focus effect via a ref so it isn't a dep there (that would clear the live timer on
  // every tab switch); the [isActive, permission] effect below owns the live toggling.
  const isActiveRef = useRef(isActive)
  isActiveRef.current = isActive

  // Guards a second pair attempt while one is in flight (rapid re-scans).
  const pairingRef = useRef(false)
  // Same guard for the address path: once an address has been handed off, ignore the burst of
  // follow-up frames vision-camera fires for the same code. Today the handoff uses router.replace,
  // which unmounts this modal — so it only needs resetting on Try again. It's also reset on focus
  // cleanup so a future path that keeps the scanner mounted (e.g. back-nav from the Send flow) can't
  // leave it stuck swallowing every scan.
  const handledRef = useRef(false)
  // Set true when the timeout fires; later writes for that attempt become no-ops.
  const cancelledRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Flipped on unmount so a pair() that resolves afterwards can't write state or navigate.
  const mountedRef = useRef(true)
  useEffect(() => () => void (mountedRef.current = false), [])

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const toError = useCallback((message: string) => {
    setErrorMessage(message)
    setStatus('error')
    setIsCameraActive(false)
  }, [])

  useFocusEffect(
    useCallback(() => {
      if (isActiveRef.current && permission === 'granted' && statusRef.current === 'scanning') {
        setIsCameraActive(true)
      }
      return () => {
        setIsCameraActive(false)
        clearTimer()
        handledRef.current = false
      }
    }, [permission, clearTimer]),
  )

  // Pause the camera while the tab is hidden, resume on return; status/error are left intact so an
  // in-progress scan survives the switch.
  useEffect(() => {
    if (!isActive) {
      setIsCameraActive(false)
      return
    }
    if (permission === 'granted' && statusRef.current === 'scanning') {
      setIsCameraActive(true)
    }
  }, [isActive, permission])

  const startPair = useCallback(
    async (uri: string) => {
      if (pairingRef.current) {
        return
      }
      pairingRef.current = true
      cancelledRef.current = false
      setStatus('connecting')
      setIsCameraActive(false)
      timerRef.current = setTimeout(() => {
        cancelledRef.current = true
        timerRef.current = null
        pairingRef.current = false
        toError(PAIR_TIMEOUT_MESSAGE)
      }, PAIR_TIMEOUT_MS)
      try {
        const wk = await getWalletKit()
        // WalletKit.pair() can't be aborted, so on timeout we only stop reacting here — the relay
        // pairing may still complete and surface a proposal later via the global RequestSheetHost.
        await wk.pair({ uri })
        if (cancelledRef.current || !mountedRef.current) {
          return // timed out first or unmounted; the error overlay already shows / nothing to do
        }
        clearTimer()
        pairingRef.current = false
        // Proposal surfaces via the global RequestSheetHost on the screen below.
        router.back()
      } catch (e) {
        if (cancelledRef.current || !mountedRef.current) {
          return
        }
        clearTimer()
        pairingRef.current = false
        logWalletKitError('pair failed', e)
        toError(getPairErrorMessage(e))
      }
    },
    [router, toError, clearTimer],
  )

  const onScan = useCallback(
    (scanned: Code[]) => {
      const raw = scanned[0]?.value
      if (!raw || pairingRef.current || handledRef.current || status !== 'scanning') {
        return
      }
      if (isPairingUri(raw)) {
        void startPair(raw)
        return
      }
      // Not a WalletConnect URI — give the address handler a chance before failing. It navigates
      // away when it recognises an address, so this hook just needs to avoid the error overlay.
      const outcome = onAddressScanned?.(raw)
      if (outcome?.handled) {
        handledRef.current = true
        return
      }
      toError(outcome?.error ?? UNRECOGNISED_MESSAGE)
    },
    [startPair, toError, status, onAddressScanned],
  )

  const onTryAgain = useCallback(() => {
    handledRef.current = false
    setErrorMessage('')
    setStatus('scanning')
    if (permission === 'granted') {
      setIsCameraActive(true)
    }
  }, [permission])

  const onActivateCamera = useCallback(() => setIsCameraActive(true), [])

  return {
    status,
    errorMessage,
    isCameraActive,
    permission,
    requestPermission,
    openSettings,
    onScan,
    onTryAgain,
    onActivateCamera,
  }
}
