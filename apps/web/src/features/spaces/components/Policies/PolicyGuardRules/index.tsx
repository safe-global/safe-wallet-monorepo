import type { ReactElement } from 'react'
import type { MetaTransactionData } from '@safe-global/types-kit'
import { hasPolicyGuardCall } from '@/features/policy-guard/public/services/policyGuardEncoders'
import useChainId from '@/hooks/useChainId'
import AllowlistCalls from '../RecipientAllowlistFlow/ReviewStep/AllowlistCalls'
import SetupDelay from '../RecipientAllowlistFlow/ReviewStep/SetupDelay'
import { useTransactionCalls } from '../RecipientAllowlistFlow/hooks/useTransactionCalls'

const NO_CALLS: never[] = []

export type PolicyGuardRulesProps = {
  transaction?: MetaTransactionData
  /** An executed transaction gets no delay and no warning about rules that the app cannot show: nobody signs it any more. */
  isExecuted?: boolean
}

/** The rules of a transaction of the current Safe that calls a known policy guard; nothing for any other transaction. */
const PolicyGuardRules = ({ transaction, isExecuted = false }: PolicyGuardRulesProps): ReactElement | null => {
  const chainId = useChainId()
  const calls = useTransactionCalls(transaction) ?? NO_CALLS

  if (!hasPolicyGuardCall(chainId, calls)) {
    return null
  }

  return (
    <div className="flex flex-col gap-4">
      {!isExecuted && <SetupDelay calls={calls} />}
      <AllowlistCalls calls={calls} requestLookup={isExecuted ? 'quiet' : 'warn'} />
    </div>
  )
}

export default PolicyGuardRules
