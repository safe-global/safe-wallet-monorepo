import { useEffect, useEffectEvent, type ReactElement } from 'react'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { ThreatAnalysisResults } from '@safe-global/utils/features/safe-shield/types'
import type { AsyncResult } from '@safe-global/utils/hooks/useAsync'
import HnQueueAssessment from '@/features/hypernative/public/components/HnQueueAssessment'
import { useHnQueueAssessment } from '@/features/hypernative/public/hooks/useHnQueueAssessment'

const SOURCE_KEY = 'queue-tx-drawer'

type DrawerHypernativeProps = {
  safeTxHash: string
  details?: TransactionDetails
  assessment?: AsyncResult<ThreatAnalysisResults>
  isAuthenticated: boolean
}

/** The queue's Hypernative scan of this transaction, as the transaction list shows it. Inside HnQueueAssessmentProvider. */
const DrawerHypernative = ({
  safeTxHash,
  details,
  assessment,
  isAuthenticated,
}: DrawerHypernativeProps): ReactElement => {
  const { setTx } = useHnQueueAssessment()
  // setTx changes whenever the provider's state does: an effect event keeps the scan from re-registering on each
  const register = useEffectEvent((tx: TransactionDetails | undefined) => setTx(tx, SOURCE_KEY))
  useEffect(() => {
    register(details)
    return () => register(undefined)
  }, [details])

  return <HnQueueAssessment safeTxHash={safeTxHash} assessment={assessment} isAuthenticated={isAuthenticated} />
}

export default DrawerHypernative
