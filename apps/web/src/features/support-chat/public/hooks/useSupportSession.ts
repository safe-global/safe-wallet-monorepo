import { useCallback, useEffect, useState } from 'react'
import { supportApi, type SupportSession } from '@safe-global/store/gateway/support'
import { useAppDispatch } from '@/store'

export type { SupportSession } from '@safe-global/store/gateway/support'

export function useSupportSession(open: boolean, identityKey?: string) {
  const dispatch = useAppDispatch()
  const [session, setSession] = useState<{ identityKey: string; value: SupportSession }>()
  const [error, setError] = useState<string>()
  const [generation, setGeneration] = useState(0)
  const retry = useCallback(() => setGeneration((value) => value + 1), [])

  useEffect(() => {
    setSession(undefined)
    setError(undefined)
    if (!open || !identityKey) return
    let active = true
    let retryDelay = 30_000
    let timer: ReturnType<typeof setTimeout>
    let abort: (() => void) | undefined
    const load = async (refresh = false) => {
      // Keep the short-lived token out of the Redux mutation cache.
      const request = dispatch(supportApi.endpoints.createSupportSession.initiate(undefined, { track: false }))
      abort = request.abort
      let timedOut = false
      const timeout = setTimeout(() => {
        timedOut = true
        request.abort()
      }, 20_000)
      const result = await request
      clearTimeout(timeout)
      abort = undefined
      if (!active) return
      if (result.data) {
        setSession({ identityKey, value: result.data })
        setError(undefined)
        retryDelay = 30_000
        timer = setTimeout(() => void load(true), Math.max(1000, result.data.expiresAt * 1000 - Date.now() - 30_000))
        return
      }
      const status = result.error && 'status' in result.error ? result.error.status : undefined
      if (status === 401 || status === 403 || status === 404) {
        setSession(undefined)
        setError(
          status === 404
            ? 'Support is unavailable. Please try again later.'
            : 'Please sign in again to access support.',
        )
        return
      }
      setError(timedOut ? 'Support did not respond. Please try again.' : 'Unable to load support. Please try again.')
      if (refresh) {
        timer = setTimeout(() => void load(true), retryDelay)
        retryDelay = Math.min(retryDelay * 2, 300_000)
      }
    }
    void load()
    return () => {
      active = false
      abort?.()
      clearTimeout(timer)
    }
  }, [dispatch, open, identityKey, generation])

  return { session: open && identityKey === session?.identityKey ? session?.value : undefined, error, retry }
}
