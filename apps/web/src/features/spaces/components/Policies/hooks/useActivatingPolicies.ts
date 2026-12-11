import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLazyTransactionsGetTransactionByIdV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { TxEvent, txSubscribe } from '@/services/tx/txEvents'
import { localItem } from '@/services/local-storage/local'
import type {
  PendingAllowlistPolicy,
  PendingSpendingLimitPolicy,
  Policy,
} from '@safe-global/views/features/spaces/components/Policies/types'
import { getPendingTxId, isPendingChangeIndexed } from '../utils/mapPendingPolicies'
import { isAllowlistChangeServed } from '../utils/allowlistChangeServed'
import type { QueuedTxSignals } from './useQueuedTxSignals'
import { usePoliciesClock } from './usePoliciesClock'

/** How long a row reads as executed while CGW does not serve its change; the policies are polled meanwhile. */
export const MAX_HOLD_MS = 30 * 60_000

export type QueuedPolicy = PendingSpendingLimitPolicy | PendingAllowlistPolicy

/**
 * A queued row whose transaction is known to have executed, when that became known, and whether CGW served it since.
 * `restored`: read from the browser's storage, so only as executed as an earlier page load knew.
 */
type ExecutedRow = { policy: QueuedPolicy; since: number; served: boolean; restored?: boolean }

/** The executed rows of one space. */
type ExecutedRows = { resetKey: string | null; byKey: ReadonlyMap<string, ExecutedRow> }

/** A queued row's transaction: an allowlist row keeps its id across its changes. */
export const toQueuedRowKey = ({ id, safeTxHash }: Pick<QueuedPolicy, 'id' | 'safeTxHash'>): string =>
  `${id}:${safeTxHash}`

type StoredRow = Pick<ExecutedRow, 'policy' | 'since'>

// A page loaded before CGW serves an executed change finds its row in neither policy list, so the browser keeps it.
const storedRows = (resetKey: string) => localItem<StoredRow[]>(`executedPolicyRows_${resetKey}`)

const isInHold = ({ since }: StoredRow): boolean => Date.now() - since < MAX_HOLD_MS

const restoreRows = (resetKey: string | null): ExecutedRows => {
  const stored = (resetKey && storedRows(resetKey).get()) || []
  const restored = stored
    .filter(isInHold)
    .map((row): [string, ExecutedRow] => [toQueuedRowKey(row.policy), { ...row, served: false, restored: true }])

  return { resetKey, byKey: new Map(restored) }
}

const isListed = (policy: QueuedPolicy, pending: QueuedPolicy[]): boolean =>
  pending.some((next) => toQueuedRowKey(next) === toQueuedRowKey(policy))

const isChangeServed = (policy: QueuedPolicy, active: Policy[]): boolean =>
  policy.type === 'allowlist' ? isAllowlistChangeServed(policy, active) : isPendingChangeIndexed(policy, active)

// A row the pending policies still list stays activating, so it never reads as queued again next to its served change.
const isAwaitingServe = (policy: QueuedPolicy, active: Policy[], pending: QueuedPolicy[]): boolean =>
  isListed(policy, pending) || !isChangeServed(policy, active)

const NO_SIGNALS: Pick<QueuedTxSignals, 'executed' | 'failed' | 'leftQueue'> = {
  executed: new Set(),
  failed: new Set(),
  leftQueue: new Set(),
}

export type ActivatingPolicies = {
  /** The executed rows CGW does not serve yet, as activating. */
  activating: QueuedPolicy[]
  /** The executed rows whose change CGW served, by `toQueuedRowKey`. */
  served: ReadonlySet<string>
}

type Options = {
  refetch: () => void
  /** Executed rows belong to one space; a new key swaps them for the rows the browser stored for that space. */
  resetKey: string | null
  /** False until the policy queries have answered: nothing says yet what CGW serves, and there is nothing to refetch. */
  enabled: boolean
  signals?: Pick<QueuedTxSignals, 'executed' | 'failed' | 'leftQueue'>
}

const useStoreHeldRows = (executed: ExecutedRows) => {
  useEffect(() => {
    if (!executed.resetKey) return
    const held = [...executed.byKey.values()].filter((row) => !row.served && isInHold(row))
    if (held.length === 0) storedRows(executed.resetKey).remove()
    else storedRows(executed.resetKey).set(held.map(({ policy, since }) => ({ policy, since })))
  }, [executed])
}

type IsExecuted = (row: QueuedPolicy, unlessDisproved: boolean) => Promise<boolean>

// `unlessDisproved`: only a transaction that CGW reports as deleted rules out execution.
const useIsExecuted = (): IsExecuted => {
  const [getTransaction] = useLazyTransactionsGetTransactionByIdV1Query()

  return useCallback(
    async (row, unlessDisproved) => {
      const { data, error } = await getTransaction({ chainId: row.safe.chainId, id: getPendingTxId(row) })
      const isDeleted = !!error && 'status' in error && error.status === 404
      return data ? data.txStatus === 'SUCCESS' : unlessDisproved && !isDeleted
    },
    [getTransaction],
  )
}

type RestoredRowsCheck = {
  resetKey: string | null
  enabled: boolean
  signals: Pick<QueuedTxSignals, 'executed'>
  isExecuted: IsExecuted
  forgetFailed: (isFailed: (txId: string) => boolean) => void
}

// A restored row's transaction can have failed since, so it is looked up once unless a signal says it still runs.
const useRecheckRestoredRows = (
  rows: ExecutedRows['byKey'],
  { resetKey, enabled, signals, isExecuted, forgetFailed }: RestoredRowsCheck,
) => {
  const rechecked = useRef(new Set<string>())
  useEffect(() => {
    if (!enabled) return
    const unchecked = [...rows].filter(([key, row]) => row.restored && !rechecked.current.has(`${resetKey}:${key}`))

    unchecked.forEach(([key, { policy }]) => {
      rechecked.current.add(`${resetKey}:${key}`)
      const txId = getPendingTxId(policy)
      if (signals.executed.has(txId)) return
      void isExecuted(policy, true).then((isStillExecuted) => {
        if (!isStillExecuted) forgetFailed((executedTxId) => executedTxId === txId)
      })
    })
  }, [enabled, resetKey, rows, signals.executed, isExecuted, forgetFailed])
}

/**
 * The queued rows known to be executed, as activating, until CGW serves their change or the hold runs out. A row is
 * known executed from `signals` while it is still listed, or from its transaction once it leaves the Space queue or the
 * pending policies. An allowlist row keeps its id across its changes, so its transaction is told apart by its hash.
 */
export const useActivatingPolicies = (
  pending: QueuedPolicy[],
  active: Policy[],
  { refetch, resetKey, enabled, signals = NO_SIGNALS }: Options,
): ActivatingPolicies => {
  const [executed, setExecuted] = useState<ExecutedRows>(() => restoreRows(resetKey))
  if (executed.resetKey !== resetKey) setExecuted(restoreRows(resetKey))
  const isExecuted = useIsExecuted()
  const now = usePoliciesClock()

  useStoreHeldRows(executed)

  /** Records rows of the space `forKey` as executed. A row keeps the time it was first recorded, so its hold runs out once. */
  const markExecuted = useCallback((forKey: string | null, rows: QueuedPolicy[]) => {
    setExecuted((current) => {
      const added = rows.filter((row) => !current.byKey.has(toQueuedRowKey(row)))
      if (current.resetKey !== forKey || added.length === 0) return current
      const byKey = new Map(current.byKey)
      added.forEach((row) => byKey.set(toQueuedRowKey(row), { policy: row, since: Date.now(), served: false }))
      return { resetKey: current.resetKey, byKey }
    })
  }, [])

  // A served row stays released: a later change, such as the apply of a request, makes it look unserved again.
  useEffect(() => {
    if (!enabled) return
    setExecuted((current) => {
      const served = [...current.byKey].filter(
        ([, row]) => !row.served && !isAwaitingServe(row.policy, active, pending),
      )
      if (served.length === 0) return current
      const byKey = new Map(current.byKey)
      served.forEach(([key, row]) => byKey.set(key, { ...row, served: true }))
      return { resetKey: current.resetKey, byKey }
    })
  }, [enabled, executed.byKey, active, pending])

  const forgetFailed = useCallback((isFailed: (txId: string) => boolean) => {
    setExecuted((current) => {
      const kept = [...current.byKey].filter(([, { policy }]) => !isFailed(getPendingTxId(policy)))
      return kept.length === current.byKey.size ? current : { resetKey: current.resetKey, byKey: new Map(kept) }
    })
  }, [])

  const lookUp = useCallback(
    async (row: QueuedPolicy, unlessDisproved: boolean) => {
      if (await isExecuted(row, unlessDisproved)) markExecuted(resetKey, [row])
    },
    [isExecuted, markExecuted, resetKey],
  )

  useRecheckRestoredRows(executed.byKey, { resetKey, enabled, signals, isExecuted, forgetFailed })

  useEffect(() => {
    markExecuted(
      resetKey,
      pending.filter((row) => signals.executed.has(getPendingTxId(row))),
    )
  }, [resetKey, pending, signals.executed, markExecuted])

  useEffect(() => {
    forgetFailed((txId) => signals.failed.has(txId))
  }, [signals.failed, forgetFailed])

  useEffect(() => {
    const forget = ({ txId }: { txId?: string }) => {
      if (txId) forgetFailed((failedTxId) => failedTxId.toLowerCase() === txId.toLowerCase())
    }
    const unsubscribes = [txSubscribe(TxEvent.REVERTED, forget), txSubscribe(TxEvent.FAILED, forget)]
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
  }, [forgetFailed])

  // A row that leaves the pending policies was executed, deleted or replaced; its transaction tells which.
  const previous = useRef<{ resetKey: string | null; pending: QueuedPolicy[] }>({ resetKey, pending: [] })
  useEffect(() => {
    const gone =
      previous.current.resetKey === resetKey ? previous.current.pending.filter((row) => !isListed(row, pending)) : []
    previous.current = { resetKey, pending }
    gone.forEach((row) => {
      if (executed.byKey.has(toQueuedRowKey(row))) return
      if (signals.executed.has(getPendingTxId(row))) markExecuted(resetKey, [row])
      else void lookUp(row, true)
    })
  }, [resetKey, pending, executed.byKey, signals.executed, markExecuted, lookUp])

  // A row that leaves the Space queue stays listed until CGW catches up, so its transaction is looked up once.
  const lookedUp = useRef(new Set<string>())
  useEffect(() => {
    if (!enabled) return
    const left = pending.filter(
      (row) =>
        signals.leftQueue.has(getPendingTxId(row)) && !lookedUp.current.has(`${resetKey}:${toQueuedRowKey(row)}`),
    )
    if (left.length === 0) return

    left.forEach((row) => lookedUp.current.add(`${resetKey}:${toQueuedRowKey(row)}`))
    // Deleted and replaced transactions leave the queue too, and the pending policies tell those apart.
    refetch()
    left.forEach((row) => void lookUp(row, false))
  }, [enabled, resetKey, pending, signals.leftQueue, refetch, lookUp])

  const activating = useMemo(
    () =>
      [...executed.byKey.values()]
        .filter(
          ({ policy, since, served }) =>
            !served && now - since < MAX_HOLD_MS && isAwaitingServe(policy, active, pending),
        )
        .map(({ policy }) => ({ ...policy, status: 'activating' as const })),
    [executed.byKey, now, active, pending],
  )
  const served = useMemo(
    () => new Set([...executed.byKey].filter(([, row]) => row.served).map(([key]) => key)),
    [executed.byKey],
  )

  return useMemo(() => ({ activating, served }), [activating, served])
}
