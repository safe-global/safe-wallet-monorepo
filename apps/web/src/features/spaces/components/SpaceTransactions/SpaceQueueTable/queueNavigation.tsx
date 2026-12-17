import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from 'react'
import type { QueueStatus } from '@safe-global/views/features/spaces/components/SpaceQueue/types'
import { getNonce } from '../utils'
import { getChainKey, getGroupId, type QueueGroup } from './queueGroups'
import type { QueueListItem } from './queueList'

export type QueueTarget = { safeAddress: string; chainId: string; nonce: number; status?: QueueStatus }

/** How long the row the user was taken to stays highlighted, then how long the highlight fades */
export const HIGHLIGHT_MS = 2000
export const HIGHLIGHT_FADE_MS = 700

const matches = (scopeKey: string, nonce: number | undefined, target: QueueTarget): boolean =>
  scopeKey === getChainKey(target.safeAddress, target.chainId) && nonce === target.nonce

// Of the options sharing the nonce, the first in the target's status, else the first
export const findTargetIndex = (items: QueueListItem[], target: QueueTarget): number => {
  const indexes = items.flatMap((item, index) =>
    item.kind === 'transaction' && matches(item.scopeKey, getNonce(item.item.transaction), target) ? [index] : [],
  )
  const preferred = indexes.find((index) => {
    const item = items[index]
    return item.kind === 'transaction' && item.status === target.status
  })
  return preferred ?? indexes[0] ?? -1
}

export const findTargetGroupId = (groups: QueueGroup[], target: QueueTarget): string | undefined => {
  const group = groups.find(
    (candidate) =>
      candidate.kind !== 'all' &&
      candidate.units.some((unit) =>
        unit.transactions.some(({ item }) => matches(unit.scopeKey, getNonce(item.transaction), target)),
      ),
  )
  return group && getGroupId(group)
}

export type HighlightPhase = 'on' | 'fading'

/** Rows subscribe to their own id, so a go-to re-renders only the rows it highlights */
export const createHighlightStore = () => {
  let state: { txId: string; phase: HighlightPhase; focus: boolean; seq: number } | undefined
  let seq = 0
  let timers: ReturnType<typeof setTimeout>[] = []
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())
  const clearTimers = () => {
    timers.forEach(clearTimeout)
    timers = []
  }

  return {
    highlight: (txId: string) => {
      clearTimers()
      seq += 1
      state = { txId, phase: 'on', focus: true, seq }
      notify()
      timers = [
        setTimeout(() => {
          if (state) {
            state = { ...state, phase: 'fading' }
          }
          notify()
        }, HIGHLIGHT_MS),
        setTimeout(() => {
          state = undefined
          notify()
        }, HIGHLIGHT_MS + HIGHLIGHT_FADE_MS),
      ]
    },
    getPhase: (txId: string): HighlightPhase | undefined => (state?.txId === txId ? state.phase : undefined),
    /** Counts the go-tos, so a second one to a row still highlighted moves the focus again */
    getSeq: (txId: string): number | undefined => (state?.txId === txId ? state.seq : undefined),
    /** True once, for the highlighted row: it takes the focus when it mounts or is highlighted */
    takeFocus: (txId: string): boolean => {
      if (state?.txId !== txId || !state.focus) {
        return false
      }
      state = { ...state, focus: false }
      return true
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    dispose: clearTimers,
  }
}

export type HighlightStore = ReturnType<typeof createHighlightStore>

/** The row the drawer shows. Rows subscribe to their own id, so stepping re-renders only the two rows it moves between. */
export const createActiveStore = () => {
  let activeId: string | undefined
  const listeners = new Set<() => void>()
  return {
    set: (txId: string | undefined) => {
      if (txId === activeId) {
        return
      }
      activeId = txId
      listeners.forEach((listener) => listener())
    },
    isActive: (txId: string): boolean => activeId === txId,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

type ActiveStore = ReturnType<typeof createActiveStore>

type Reveal = (target: QueueTarget, txId: string) => void

type QueueTxRow = Extract<QueueListItem, { kind: 'transaction' }>

/**
 * Links the drawer, which lives outside the table so it stays when the table unmounts, to the table's rows.
 * Its functions never change, so the rows and the drawer don't re-render when the other side does.
 */
export const createQueueDrawerBridge = () => {
  const active = createActiveStore()
  let opener: ((txId: string) => void) | undefined
  let revealer: Reveal | undefined
  // A reveal asked for before the table mounts, replayed once it does
  let pendingReveal: Parameters<Reveal> | undefined
  let visible: QueueTxRow[] = []
  let lastCall: symbol | undefined
  let visibleIds: string[] = []
  const listeners = new Set<() => void>()

  return {
    active,
    openTx: (txId: string) => opener?.(txId),
    setOpener: (next: (txId: string) => void) => {
      opener = next
      return () => {
        if (opener === next) {
          opener = undefined
        }
      }
    },
    /** Scrolls the table to a row without highlighting it, or once the table is there */
    reveal: (target: QueueTarget, txId: string) => {
      if (revealer) {
        revealer(target, txId)
      } else {
        pendingReveal = [target, txId]
      }
    },
    /** Drops a reveal still waiting for the table, as the drawer closes */
    cancelReveal: () => {
      pendingReveal = undefined
    },
    setRevealer: (next: Reveal) => {
      revealer = next
      if (pendingReveal) {
        const [target, txId] = pendingReveal
        pendingReveal = undefined
        next(target, txId)
      }
      return () => {
        if (revealer === next) {
          revealer = undefined
        }
      }
    },
    /** The rows the table shows, in order: J and K step through these */
    getVisible: (): QueueTxRow[] => visible,
    getVisibleIds: (): string[] => visibleIds,
    /** Returns a cleanup that empties the list unless newer rows replaced these first */
    setVisible: (rows: QueueTxRow[]) => {
      // Rows, not only ids: a row the drawer falls back to refreshes when its data changes
      const update = (next: QueueTxRow[]) => {
        if (next.length === visible.length && next.every((row, index) => row === visible[index])) {
          return
        }
        visible = next
        visibleIds = next.map((row) => row.item.transaction.id)
        listeners.forEach((listener) => listener())
      }
      const call = Symbol()
      lastCall = call
      update(rows)
      return () =>
        queueMicrotask(() => {
          if (lastCall === call) {
            update([])
          }
        })
    },
    subscribeVisible: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export type QueueDrawerBridge = ReturnType<typeof createQueueDrawerBridge>

/** Exported for tests, which hand in a bridge they can drive; the app mounts QueueDrawerProvider */
export const QueueDrawerContext = createContext<QueueDrawerBridge | undefined>(undefined)

/** One bridge for the table and the drawer, which sits outside the table so it stays when the table unmounts */
export const QueueDrawerProvider = ({ children }: { children: ReactNode }): ReactElement => {
  const [bridge] = useState(createQueueDrawerBridge)
  return <QueueDrawerContext.Provider value={bridge}>{children}</QueueDrawerContext.Provider>
}

const useRequiredBridge = (): QueueDrawerBridge => {
  const bridge = useContext(QueueDrawerContext)
  if (!bridge) {
    throw new Error('The queue drawer must be used within a QueueDrawerProvider')
  }
  return bridge
}

/**
 * The table's side: hands the drawer the rows it shows and a way to scroll to one, and returns what the rows need
 * to open a transaction and mark the one shown. Without a provider, rows don't open the drawer.
 */
export const useQueueDrawerTable = (
  items: QueueListItem[],
  goTo: (target: QueueTarget, options?: GoToOptions) => void,
): Pick<QueueDrawerBridge, 'openTx' | 'active'> | undefined => {
  const bridge = useContext(QueueDrawerContext)
  useEffect(() => bridge?.setRevealer((target, txId) => goTo(target, { quiet: true, txId })), [bridge, goTo])
  useEffect(() => bridge?.setVisible(items.filter((item) => item.kind === 'transaction')), [bridge, items])
  return useMemo(() => bridge && { openTx: bridge.openTx, active: bridge.active }, [bridge])
}

/** The host's side: row clicks open `openTx`, and the row of `txId` shows as the one in the drawer */
export const useQueueDrawerHost = (txId: string | undefined, openTx: (txId: string) => void): void => {
  const bridge = useRequiredBridge()
  useEffect(() => bridge.setOpener(openTx), [bridge, openTx])
  useEffect(() => {
    bridge.active.set(txId)
    if (!txId) {
      bridge.cancelReveal()
    }
  }, [bridge, txId])
}

/** The drawer's side: the rows the table shows, in order, and a way to scroll the table to one */
export const useQueueDrawerRows = (): { visibleRows: QueueTxRow[]; reveal: QueueDrawerBridge['reveal'] } => {
  const bridge = useRequiredBridge()
  const visibleRows = useSyncExternalStore(bridge.subscribeVisible, bridge.getVisible, bridge.getVisible)
  return { visibleRows, reveal: bridge.reveal }
}

/** `quiet` only scrolls to the row, so the drawer keeps the focus. `txId` picks that row among the options at the nonce. */
export type GoToOptions = { quiet?: boolean; txId?: string }

type QueueNavigation = {
  goTo: (target: QueueTarget, options?: GoToOptions) => void
  highlights: HighlightStore
  /** Opens a transaction in the drawer */
  openTx?: (txId: string) => void
  active?: ActiveStore
}

export const QueueNavigationContext = createContext<QueueNavigation | null>(null)

export const useQueueGoTo = (): QueueNavigation['goTo'] | undefined => useContext(QueueNavigationContext)?.goTo

export const useQueueOpenTx = (): QueueNavigation['openTx'] => useContext(QueueNavigationContext)?.openTx

const noSubscribe = () => () => {}
const none = () => undefined
const notActive = () => false

export const useIsRowActive = (txId: string): boolean => {
  const active = useContext(QueueNavigationContext)?.active
  const read = active ? () => active.isActive(txId) : notActive
  return useSyncExternalStore(active?.subscribe ?? noSubscribe, read, read)
}

export const useRowHighlight = (
  txId: string,
): { phase: HighlightPhase | undefined; seq: number | undefined; takeFocus: () => boolean } => {
  const highlights = useContext(QueueNavigationContext)?.highlights
  const subscribe = highlights?.subscribe ?? noSubscribe
  const readPhase = highlights ? () => highlights.getPhase(txId) : none
  const readSeq = highlights ? () => highlights.getSeq(txId) : none
  const phase = useSyncExternalStore(subscribe, readPhase, readPhase)
  const seq = useSyncExternalStore(subscribe, readSeq, readSeq)
  const takeFocus = useCallback(() => highlights?.takeFocus(txId) ?? false, [highlights, txId])
  return { phase, seq, takeFocus }
}
