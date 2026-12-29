import { useCallback, useLayoutEffect, useRef } from 'react'
import { useRouter, type NextRouter } from 'next/router'

export const TX_QUERY_PARAM = 'tx'

const withoutTx = (query: NextRouter['query']): NextRouter['query'] => {
  const { [TX_QUERY_PARAM]: _tx, ...rest } = query
  return rest
}

const pageKey = (query: NextRouter['query']): string =>
  JSON.stringify(Object.entries(withoutTx(query)).sort(([a], [b]) => a.localeCompare(b)))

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

  // The page's URL, without the tx param, when the drawer pushed its own history entry; undefined when it pushed none
  const pushedFromRef = useRef<string>(undefined)
  useLayoutEffect(() => {
    if (!txId) {
      pushedFromRef.current = undefined
    }
  }, [txId])

  const setTx = useCallback((next: string | undefined, navigate: 'push' | 'replace') => {
    const current = routerRef.current
    const query = withoutTx(current.query)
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
      if (!isOpen) {
        pushedFromRef.current = pageKey(routerRef.current.query)
      }
      setTx(next, isOpen ? 'replace' : 'push')
    },
    [setTx],
  )

  // Steps back over the entry opening pushed, unless the page changed its URL since (a flow opening adds the Safe):
  // Back would undo that, so it replaces, as it does for a drawer a link opened
  const closeTx = useCallback(() => {
    const pushedFrom = pushedFromRef.current
    pushedFromRef.current = undefined
    if (pushedFrom !== pageKey(routerRef.current.query)) {
      return setTx(undefined, 'replace')
    }
    routerRef.current.back()
  }, [setTx])

  return { txId, openTx, closeTx }
}
