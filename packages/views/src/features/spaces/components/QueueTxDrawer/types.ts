import type { ReactNode } from 'react'
import type { TypeSectionProps } from './variants/types'

export type QueueTxTone = 'muted' | 'success' | 'warning' | 'destructive'

/** An address the drawer shows in full, with its address book or gateway name */
export type QueueTxParty = { address: string; name?: string; logoUri?: string }

/** What a row shows on its right. `unavailable` is a part of the design with no data source yet. */
export type QueueTxValue =
  | { kind: 'text'; text: string; tone?: QueueTxTone }
  | { kind: 'mono'; text: string }
  /** `inline` is the one-line identity, for a party that's context rather than a destination; `tag` sits beside it */
  | { kind: 'party'; party: QueueTxParty; inline?: boolean; tag?: string }
  | { kind: 'token'; amount: string; logoUri?: string; detail?: string }
  | { kind: 'network'; name: string; logoUri?: string; tone?: 'warning' }
  | { kind: 'badge'; text: string; variant: 'outline' | 'warning' | 'success' }
  | { kind: 'code'; method: string; target?: string }
  | { kind: 'unavailable' }
  | { kind: 'loading' }

/** `id` keys the row when two can share a label, such as unnamed arguments */
export type QueueTxRow = { id?: string; label: string; value: QueueTxValue }

export type QueueTxAlert = { id: string; tone: 'error' | 'warning' | 'info'; title: string; description?: string }

export type QueueTxStatus = { label: string; tone: 'success' | 'warning'; hint: string }

export type QueueTxSummary = {
  status?: QueueTxStatus
  app?: { name: string; logoUri?: string }
  /** The rows after Action: who the transaction goes from and to, then the details of its type */
  rows: QueueTxRow[]
  proposed: string
  createdBy: QueueTxValue
}

export type QueueTxRunsAfter = {
  nonce: number
  /** Earlier nonces still queued before this one, the blocker included */
  earlier: number
  detail: string
  onOpen?: () => void
}

export type QueueTxSameNonce = { id: string; nonce: number; label: string; signatures: string; onOpen: () => void }

export type QueueTxFlag = { key: string; label: string; variant: 'warning' | 'success'; hint: string }

/** The Conflicts title row: a chip when it waits on another transaction, else a short text */
export type QueueTxConflictsSummary = { kind: 'chip' | 'text'; label: string; tone?: QueueTxTone }

export type QueueTxConflicts = {
  summary?: QueueTxConflictsSummary
  runsAfter?: QueueTxRunsAfter
  sameNonce: QueueTxSameNonce[]
  flags: QueueTxFlag[]
}

/** The Security title row, counted only from checks that ran */
export type QueueTxSecurityVerdict = {
  state: 'issues' | 'checking' | 'passed' | 'partial' | 'notRun'
  label: string
}

export type QueueTxSecurity = {
  /** The Hypernative scan; absent when the Safe isn't eligible */
  hypernative?: ReactNode
  simulation: ReactNode
  verdict: QueueTxSecurityVerdict
}

export type QueueTxNote = { text: string; author?: string; date?: string }

export type QueueTxDataField = { label: string; value: string; mono?: boolean }

export type QueueTxTechnical =
  | { state: 'loading' }
  | { state: 'error'; onRetry: () => void }
  | {
      state: 'ready'
      method?: string
      data: QueueTxDataField[]
      hashes: QueueTxDataField[]
      json: string
    }

export type QueueTxSignatureRow =
  | { id: string; status: 'created'; name: string; time?: string }
  | {
      id: string
      status: 'signed' | 'needed' | 'not-needed'
      signer: QueueTxParty
      time?: string
      you?: boolean
    }

export type QueueTxSignatures = {
  count: number
  threshold: number
  tone: 'success' | 'warning'
  rows: QueueTxSignatureRow[]
  /** Loading until the details list who signed */
  loading: boolean
  meta?: string
  note?: string
}

export type SectionsMode = 'default' | 'expanded' | 'collapsed'

/** "Expand all" and "Collapse all" bump `version`, so a section re-applies the mode each time they're pressed */
export type SectionsState = { mode: SectionsMode; version: number }

export type QueueTxDrawerModel = {
  id: string
  nonce?: number
  /** `title` is what the transaction does, e.g. "Send 500 USDC"; `subtitle` is "Safe · Nonce #n · Network" */
  header: { title: string; safeAddress: string; subtitle: string }
  alerts: QueueTxAlert[]
  summary: QueueTxSummary
  conflicts: QueueTxConflicts
  note?: QueueTxNote
  typeSection: TypeSectionProps
  technical: QueueTxTechnical
  signatures: QueueTxSignatures
  hint?: string
  /** Set when the transaction's details failed to load */
  detailsError?: { onRetry: () => void }
}
