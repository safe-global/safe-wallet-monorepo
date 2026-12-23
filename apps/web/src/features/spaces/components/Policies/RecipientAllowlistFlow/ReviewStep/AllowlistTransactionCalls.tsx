import type { ReactElement } from 'react'
import type { SafeTransaction } from '@safe-global/types-kit'
import { useTransactionCalls } from '../hooks/useTransactionCalls'
import AllowlistCalls, { type AllowlistCallsProps } from './AllowlistCalls'

type AllowlistTransactionCallsProps = Pick<
  AllowlistCallsProps,
  'requestedConfigurations' | 'invalidatedConfigurations' | 'describeRoot'
> & {
  safeTx?: SafeTransaction
}

/** The create review's rule-by-rule calls, for a transaction built elsewhere: an apply, or a queued setup. */
const AllowlistTransactionCalls = ({
  safeTx,
  requestedConfigurations,
  invalidatedConfigurations,
  describeRoot,
}: AllowlistTransactionCallsProps): ReactElement | null => (
  <AllowlistCalls
    calls={useTransactionCalls(safeTx?.data)}
    requestedConfigurations={requestedConfigurations}
    invalidatedConfigurations={invalidatedConfigurations}
    describeRoot={describeRoot}
  />
)

export default AllowlistTransactionCalls
