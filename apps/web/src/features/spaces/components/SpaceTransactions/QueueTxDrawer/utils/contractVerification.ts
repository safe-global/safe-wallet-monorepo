import type { QueueTxValue } from '@safe-global/views/features/spaces/components/QueueTxDrawer/types'
import {
  ContractStatus,
  StatusGroup,
  type ContractAnalysisResults,
} from '@safe-global/utils/features/safe-shield/types'
import { getPrimaryResult } from '@safe-global/utils/features/safe-shield/utils'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import { sameAddress } from '@safe-global/utils/utils/addresses'
import { LOADING, text, UNAVAILABLE } from './format'

const VERIFICATION_VALUES: Partial<Record<string, QueueTxValue>> = {
  [ContractStatus.VERIFIED]: text('Verified', 'success'),
  [ContractStatus.NOT_VERIFIED]: text('Not verified', 'warning'),
  [ContractStatus.NOT_VERIFIED_BY_SAFE]: text('New to Safe{Wallet}', 'muted'),
}

const getVerificationStatus = (data: ContractAnalysisResults, contract: string): string | undefined => {
  const result = Object.entries(data).find(([address]) => sameAddress(address, contract))?.[1]
  return getPrimaryResult(result?.[StatusGroup.CONTRACT_VERIFICATION] ?? [])?.type
}

/** The contract's verification as Safe Shield reports it; unavailable when the analysis did not run, failed or has no answer */
export const getContractVerification = (
  analysis: AsyncResult<ContractAnalysisResults> | undefined,
  contract: string,
): QueueTxValue => {
  const [data, error, loading] = analysis ?? []
  if (loading) return LOADING
  if (error || !data) return UNAVAILABLE
  const status = getVerificationStatus(data, contract)
  return (status ? VERIFICATION_VALUES[status] : undefined) ?? UNAVAILABLE
}
