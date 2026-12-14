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

  // Whether the open drawer added its own history entry, which closing can then step back over
  const pushedRef = useRef(false)
  useLayoutEffect(() => {
    if (!txId) pushedRef.current = false
  }, [txId])

  const setTx = useCallback((next: string | undefined, navigate: 'push' | 'replace') => {
    const current = routerRef.current
    const { [TX_QUERY_PARAM]: _current, ...query } = current.query
    void current[navigate](
      { pathname: current.pathname, query: next ? { ...query, [TX_QUERY_PARAM]: next } : query },
      undefined,
      { shallow: true, scroll: false },
    )
  }, [])

  // One entry per visit: opening pushes, moving between transactions replaces
  const openTx = useCallback(
    (next: string) => {
      const isOpen = Boolean(routerRef.current.query[TX_QUERY_PARAM])
      if (!isOpen) pushedRef.current = true
      setTx(next, isOpen ? 'replace' : 'push')
    },
    [setTx],
  )

  // Stepping back removes the entry opening pushed; a drawer opened by a link has none, so it replaces
  const closeTx = useCallback(() => {
    if (!pushedRef.current) return setTx(undefined, 'replace')
    pushedRef.current = false
    routerRef.current.back()
  }, [setTx])

  return { txId, openTx, closeTx }
}
