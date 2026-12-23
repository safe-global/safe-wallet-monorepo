import type { ReactNode } from 'react'
import type { QueueTxParty, QueueTxRow, QueueTxValue } from '../types'

export enum TypeSectionKind {
  NONE = 'none',
  BATCH = 'batch',
  SWAP_ORDER = 'swapOrder',
  CONTRACT_CALL = 'contractCall',
}

export type BatchTransfer = { amount: string; symbol: string; logoUri?: string; recipient: QueueTxParty }

/** An ERC-20 approve of a token the gateway knows: how much the spender may move */
export type BatchApproval = { amount: string; logoUri?: string; spender: QueueTxParty }

export type BatchAction = {
  id: string
  method: string
  /** The contract method the call runs on `to`; unset for a plain transfer or a call that couldn't be decoded */
  call?: string
  to: QueueTxParty
  /** The native value the call sends; undefined when it sends none */
  value?: QueueTxValue
  /** The call's decoded arguments; empty for a transfer or a call that couldn't be decoded */
  parameters: QueueTxRow[]
  /** Set when the call is a token or native transfer, so its row can say what it sends and to whom */
  transfer?: BatchTransfer
  /** Set when the call approves a token, so its row can say who may spend how much */
  approval?: BatchApproval
}

/** The decoded calls: loading with the details, failed with them, or ready (empty when they couldn't be decoded) */
export type BatchActions = { state: 'loading' } | { state: 'error' } | { state: 'ready'; items: BatchAction[] }

export type BatchSectionProps = {
  /** "Batch" by default; a swap or bridge whose call is a batch names itself */
  title?: string
  /** "3 actions" in the section's title row */
  summary: string
  rows: QueueTxRow[]
  /** Unset for a LI.FI swap or bridge that is a single call */
  actions?: BatchActions
}

/** The order's status in the section's title row: "Open", "Filled", "Partially filled"…, warning toned when expired */
export type SwapOrderStatus = { label: string; tone?: 'warning' }

/** `actions` is unset when the order is a single call rather than a batch */
export type SwapOrderSectionProps = { status: SwapOrderStatus; rows: QueueTxRow[]; actions?: BatchActions }

export type ContractCallSectionProps = { rows: QueueTxRow[] }

/** The section that follows Security, for the types whose details don't fit in Summary */
export type TypeSectionProps =
  | { kind: TypeSectionKind.NONE }
  | ({ kind: TypeSectionKind.BATCH } & BatchSectionProps)
  | ({ kind: TypeSectionKind.SWAP_ORDER } & SwapOrderSectionProps)
  | ({ kind: TypeSectionKind.CONTRACT_CALL } & ContractCallSectionProps)

/** Replaces a type section's own title, for a section shown in another section's place */
export type SectionHeading = {
  title: ReactNode
  /** Beside the section's own detail on the right, e.g. a link */
  action?: ReactNode
  defaultOpen?: boolean
}

/** The transaction a nested Safe approval or execution runs on the child Safe */
export type QueueTxNested =
  | { state: 'loading' }
  | { state: 'error' }
  /** `rows` hold a type that fits in Summary, such as a transfer; a type with its own section carries its rows in it */
  | { state: 'ready'; section: TypeSectionProps; rows: QueueTxRow[] }
