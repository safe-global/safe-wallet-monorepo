import type { ReactNode } from 'react'
import type {
  ConfigurationChange,
  ReviewConfiguration,
  ReviewTokenTransfers,
} from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/types'
import type { ConfigurationGroup } from '@safe-global/views/features/spaces/components/Policies/PolicyConfigurationsReview/configurationGroups'
import type { QueueTxParty, QueueTxRow, QueueTxValue } from '../types'

export enum TypeSectionKind {
  NONE = 'none',
  BATCH = 'batch',
  SWAP_ORDER = 'swapOrder',
  CONTRACT_CALL = 'contractCall',
}

export type BatchTransfer = { amount: string; symbol: string; logoUri?: string; recipient: QueueTxParty }

/** A configuration of a policy guard call; its contract data is one row per field of it */
export type PolicyConfigurationItem = Omit<ReviewConfiguration, 'contractData'> & { contractData: QueueTxRow[] }

type PolicyTransfers = Omit<ReviewTokenTransfers, 'icon' | 'recipients' | 'contractData'> & {
  logoUri?: string
  recipients: (QueueTxParty & { change?: ConfigurationChange })[]
  contractData: QueueTxRow[]
}

/** The configurations a policy guard call sets; unavailable when a requested root's configurations aren't stored or don't match it */
export type PolicyConfigurations =
  | { state: 'loading' }
  | { state: 'unavailable' }
  | ({ state: 'ready'; transfers: PolicyTransfers[] } & Record<ConfigurationGroup, PolicyConfigurationItem[]>)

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
  /** Set when the call configures a known policy guard */
  policyConfigurations?: PolicyConfigurations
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

export type ContractCallSectionProps = { rows: QueueTxRow[]; policyConfigurations?: PolicyConfigurations }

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
  /** `rows` hold a type that fits in Summary, such as a transfer; `section` the types with their own section */
  | { state: 'ready'; section: TypeSectionProps; rows: QueueTxRow[] }
