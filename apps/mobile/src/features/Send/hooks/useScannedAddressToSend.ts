import { useCallback } from 'react'
import { useRouter } from 'expo-router'
import { useAppSelector } from '@/src/store/hooks'
import { selectActiveChain } from '@/src/store/chains'
import { resolveScannedRecipient } from '../services/scannedRecipient'

type NavigateMode = 'dismissTo' | 'replace'

// Monotonically increasing nonce so each navigation re-triggers the recipient screen's effect even
// when the same address is scanned twice; deterministic, unlike Date.now() which can collide within
// a millisecond. Intentionally a module-level singleton — do NOT move it into a useRef: the scanner
// unmounts on navigation, so a per-instance ref would reset to 0 and break cross-mount uniqueness.
let scanSeq = 0

// Network check and navigation into Send shared by the in-Send and header QR scanners.
export const useScannedAddressToSend = () => {
  const router = useRouter()
  const activeChain = useAppSelector(selectActiveChain)

  const resolveRecipient = useCallback((raw: string) => resolveScannedRecipient(raw, activeChain), [activeChain])

  // `dismissTo` pops back to the recipient screen already in the Send stack (the in-Send scanner).
  // `replace` swaps the standalone scanner modal for the Send flow so the back stack matches the
  // home-screen Send button (tabs → recipient).
  const navigateToRecipient = useCallback(
    (address: string, mode: NavigateMode = 'dismissTo') => {
      const target = {
        pathname: '/(send)/recipient' as const,
        params: { scannedAddress: address, scanNonce: String(++scanSeq) },
      }

      if (mode === 'replace') {
        router.replace(target)
      } else {
        router.dismissTo(target)
      }
    },
    [router],
  )

  return { resolveRecipient, navigateToRecipient }
}
