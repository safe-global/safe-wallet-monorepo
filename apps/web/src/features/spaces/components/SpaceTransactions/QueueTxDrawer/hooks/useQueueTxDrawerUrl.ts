import { useCallback, useLayoutEffect, useRef } from 'react'
import { useRouter } from 'next/router'

export const TX_QUERY_PARAM = 'tx'

/** The open transaction lives in the URL, so a link opens it and closing leaves the rest of the page as it was */
export const useQueueTxDrawerUrl = (): {
  txId: string | undefined
  openTx: (txId: string) => void
  closeTx: () => void
} => {
  const router = useRouter()
  const value = router.query[TX_QUERY_PARAM]
  const txId = typeof value === 'string' && value ? value : undefined

  // Next hands out a new router on every route change: read through a ref so openTx and closeTx never change
  const routerRef = useRef(router)
  useLayoutEffect(() => {
    routerRef.current = router
  }, [router])

  const setTx = useCallback((next: string | undefined, navigate: 'push' | 'replace') => {
    const current = routerRef.current
    const { [TX_QUERY_PARAM]: _current, ...query } = current.query
    void current[navigate](
      { pathname: current.pathname, query: next ? { ...query, [TX_QUERY_PARAM]: next } : query },
      undefined,
      { shallow: true, scroll: false },
    )
  }, [])

  // Opening pushes an entry so Back closes the drawer; closing replaces so the drawer leaves no extra entry behind
  const openTx = useCallback((next: string) => setTx(next, 'push'), [setTx])
  const closeTx = useCallback(() => setTx(undefined, 'replace'), [setTx])

  return { txId, openTx, closeTx }
}
