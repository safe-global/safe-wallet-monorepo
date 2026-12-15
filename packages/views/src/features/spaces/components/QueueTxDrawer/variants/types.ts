import type { QueueTxParty, QueueTxRow, QueueTxValue } from '../types'

export enum TypeSectionKind {
  NONE = 'none',
  BATCH = 'batch',
  SWAP_ORDER = 'swapOrder',
  CONTRACT_CALL = 'contractCall',
}

export type BatchAction = {
  id: string
  method: string
  to: QueueTxParty
  value: QueueTxValue
  /** The call's decoded arguments; empty for a transfer or a call that couldn't be decoded */
  parameters: QueueTxRow[]
}

/** The decoded calls: loading with the details, failed with them, or ready (empty when they couldn't be decoded) */
export type BatchActions = { state: 'loading' } | { state: 'error' } | { state: 'ready'; items: BatchAction[] }

export type BatchSectionProps = {
  /** "3 actions" in the section's title row */
  summary: string
  rows: QueueTxRow[]
  actions: BatchActions
}

/** The order's status in the section's title row: "Open", "Filled", "Partly filled"…, warning toned when expired */
export type SwapOrderStatus = { label: string; tone?: 'warning' }

export type SwapOrderSectionProps = { status: SwapOrderStatus; rows: QueueTxRow[] }

export type ContractCallSectionProps = { rows: QueueTxRow[] }

/** The section that follows Security, for the types whose details don't fit in Summary */
export type TypeSectionProps =
  | { kind: TypeSectionKind.NONE }
  | ({ kind: TypeSectionKind.BATCH } & BatchSectionProps)
  | ({ kind: TypeSectionKind.SWAP_ORDER } & SwapOrderSectionProps)
  | ({ kind: TypeSectionKind.CONTRACT_CALL } & ContractCallSectionProps)
