import { useCallback, useMemo } from 'react'
import { useAppDispatch, useAppSelector } from '@/src/store/hooks'
import { useDefinedActiveSafe } from '@/src/store/hooks/activeSafe'
import { selectActiveSigner, setActiveSigner } from '@/src/store/activeSignerSlice'
import { selectSafeInfo } from '@/src/store/safesSlice'
import type { Signer } from '@/src/store/signersSlice'
import { selectSigners } from '@/src/store/signersSlice'
import type { RootState } from '@/src/store'

function resolveActiveSigner(current: Signer | undefined, available: Signer[]): Signer | undefined {
  if (available.length === 0 || current === undefined) {
    return undefined
  }
  return available.find((s) => s.value === current.value)
}

export function useEnsureActiveSigner() {
  const dispatch = useAppDispatch()
  const activeSafe = useDefinedActiveSafe()
  const owners = useAppSelector((state: RootState) => {
    const chainSafe = selectSafeInfo(state, activeSafe.address)?.[activeSafe.chainId]
    return chainSafe?.owners
  })
  const signers = useAppSelector(selectSigners)
  const currentActiveSigner = useAppSelector((state: RootState) => selectActiveSigner(state, activeSafe.address))

  const availableSigners: Signer[] = useMemo(() => {
    return (owners ?? [])
      .map((owner) => signers[owner.value])
      .filter((signer): signer is Signer => signer !== undefined)
  }, [owners, signers])

  const activeSigner = resolveActiveSigner(currentActiveSigner, availableSigners)

  const ensureActiveSigner = useCallback(() => {
    if (availableSigners.length === 0) {
      return
    }
    const isValid = currentActiveSigner && availableSigners.some((s) => s.value === currentActiveSigner.value)
    if (!isValid) {
      dispatch(
        setActiveSigner({
          safeAddress: activeSafe.address,
          signer: availableSigners[0],
        }),
      )
    }
  }, [availableSigners, currentActiveSigner, dispatch, activeSafe.address])

  return { activeSigner, availableSigners, ensureActiveSigner }
}
