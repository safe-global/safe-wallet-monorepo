import type { Proposer, ProposerPolicy } from '../../types'

export type ProposerRef = {
  policy: ProposerPolicy
  proposer: Proposer
}

export type ProposerDetailsArgs = ProposerRef & {
  /** Opens the remove confirmation. */
  onRemove: () => void
  /** Set when the Workspace's plan does not include proposers: the remove action stays disabled. */
  isLocked?: boolean
}
