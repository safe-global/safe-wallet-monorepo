import { sameAddress } from '@safe-global/utils/utils/addresses'
import type { PolicyConfiguration } from '../types'

/** What the guard keeps one policy for. */
export type PolicyAccess = Pick<PolicyConfiguration, 'target' | 'selector' | 'operation'>

export const isSameAccess = (a: PolicyAccess, b: PolicyAccess): boolean =>
  sameAddress(a.target, b.target) &&
  a.selector.toLowerCase() === b.selector.toLowerCase() &&
  a.operation === b.operation
