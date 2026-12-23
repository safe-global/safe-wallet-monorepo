import type { ReactNode } from 'react'
import type { TypeSectionProps } from './variants/types'

export type QueueTxTone = 'muted' | 'success' | 'warning' | 'destructive'

/** An address the drawer shows in full, with its address book or gateway name */
export type QueueTxParty = { address: string; name?: string; logoUri?: string }

/** What a row shows on its right. `unavailable` is a part of the design with no data source yet. */
export type QueueTxValue =
  | { kind: 'text'; text: string; tone?: QueueTxTone }
  /** `href` links the value to an explorer, such as an order on CoW Explorer */
  | { kind: 'mono'; text: string; href?: string }
  /** `inline` is the one-line identity, for a party that's context rather than a destination; `tag` sits beside it */
  | { kind: 'party'; party: QueueTxParty; inline?: boolean; tag?: string }
  /** A list of addresses, such as an `address[]` argument, each shown like a `party` */
  | { kind: 'parties'; parties: QueueTxParty[] }
  | { kind: 'token'; amount: string; logoUri?: string; detail?: string }
  | { kind: 'network'; name: string; logoUri?: string; tone?: 'warning' }
  | { kind: 'badge'; text: string; variant: 'outline' | 'warning' | 'success' }
  /** `target` is the contract the method is called on */
  | { kind: 'code'; method: string; target?: QueueTxParty }
  /** A bar filled to `percent` (0 to 100), then `text`, such as an order's fill */
  | { kind: 'progress'; percent: number; text: string }
  | { kind: 'unavailable' }
  | { kind: 'loading' }

export type QueueTxRowId = 'to' | 'amount' | 'nonce'

/** `id` keys the row when two can share a label, such as unnamed arguments */
/** `hint` follows the label in muted text, such as a parameter's type */
export type QueueTxRow = { id?: string; label: string; hint?: string; value: QueueTxValue }

export type QueueTxAlert = { id: string; tone: 'error' | 'warning' | 'info'; title: string; description?: string }

export type QueueTxStatus = { label: string; tone: 'success' | 'warning'; hint: string }

export type QueueTxSummary = {
  status?: QueueTxStatus
  app?: { name: string; logoUri?: string }
  rows: QueueTxRow[]
}

export type QueueTxRunsAfter = {
  nonce: number
  /** Earlier nonces still queued before this one, the blocker included */
  earlier: number
  /** The user can't act until #nonce executes; a signer can still sign ahead */
  blocked: boolean
  detail: string
  onOpen?: () => void
}

export type QueueTxSameNonce = { id: string; nonce: number; label: string; signatures: string; onOpen: () => void }

export type QueueTxConflicts = {
  runsAfter?: QueueTxRunsAfter
  sameNonce: QueueTxSameNonce[]
}

/** `ok` is a passed check worth showing */
export type QueueTxSeverity = 'critical' | 'warning' | 'info' | 'ok'

export type QueueTxSecurityIssue = {
  id: string
  severity: QueueTxSeverity
  blocking: boolean
  title: string
  description: string
  row?: QueueTxRowId
  tag?: string
  link?: { href: string; label: string }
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

/**
 * `hex` renders through the app's hex data view, with show more and copy.
 * `party` marks an address, shown with its name, copy and explorer link.
 */
export type QueueTxDataField = { label: string; value: string; mono?: boolean; hex?: boolean; party?: QueueTxParty }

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

export type QueueTxNotify = { href: string } | { reason: string }

export type QueueTxSignatureRow =
  | { id: string; status: 'created'; name: string; time?: string }
  | {
      id: string
      status: 'signed' | 'needed' | 'not-needed'
      signer: QueueTxParty
      time?: string
      you?: boolean
      /** A Workspace member: a prefilled email, or why there is none */
      notify?: QueueTxNotify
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
  /** `title` is what the transaction does, e.g. "Send 500 USDC"; `subtitle` is "Safe · Network" */
  header: { title: string; safeAddress: string; subtitle: string }
  /** Queue problems that aren't about security, such as an expired order */
  alerts: QueueTxAlert[]
  summary: QueueTxSummary
  conflicts: QueueTxConflicts
  /** Most severe first */
  issues: QueueTxSecurityIssue[]
  securityOpen: boolean
  note?: QueueTxNote
  typeSection: TypeSectionProps
  technical: QueueTxTechnical
  signatures: QueueTxSignatures
  hint?: string
  /** Set when the transaction's details failed to load */
  detailsError?: { onRetry: () => void }
}
