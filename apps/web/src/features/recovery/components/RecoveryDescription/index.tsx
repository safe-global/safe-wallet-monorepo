import { Typography } from '@safe-global/views/components/ui/typography'
import { useMemo } from 'react'
import type { ReactElement } from 'react'

import EthHashInfo from '@/components/common/EthHashInfo'
import { InfoDetails } from '@safe-global/views/components/transactions/InfoDetails'
import ErrorMessage from '@/components/tx/ErrorMessage'
import { useIsRecoverer } from '../../public/hooks/useIsRecoverer'
import useSafeInfo from '@/hooks/useSafeInfo'
import { getRecoveredSafeInfo } from '../../services/transaction-list'
import type { RecoveryQueueItem } from '../../public/types'

export default function RecoveryDescription({ item }: { item: RecoveryQueueItem }): ReactElement {
  const { args, isMalicious } = item
  const { safe } = useSafeInfo()
  const isRecoverer = useIsRecoverer()

  // Keyed on the owner addresses, not the array: a safe-info refresh rebuilds the array.
  const ownersKey = safe.owners.map((owner) => owner.value).join(',')

  // biome-ignore lint/correctness/useExhaustiveDependencies: suppressed before the move to Biome
  // biome-ignore lint/plugin/unnecessaryDependencies: suppressed before the move to Biome
  const newSetup = useMemo(
    () => getRecoveredSafeInfo(safe, { to: args.to, value: args.value.toString(), data: args.data }),
    // We only render the threshold and owners
    [args.data, args.to, args.value, safe.threshold, ownersKey],
  )

  if (isMalicious) {
    return (
      <ErrorMessage>This transaction potentially calls malicious actions. We recommend cancelling it.</ErrorMessage>
    )
  }

  // TODO: Improve by using Tenderly to check if the proposal will fail
  if (!newSetup || newSetup.owners.length === 0) {
    return (
      <ErrorMessage>
        This recovery proposal will fail as the owner structure has since been modified. We recommend cancelling it
        {isRecoverer ? ' and trying again' : ''}.
      </ErrorMessage>
    )
  }

  return (
    <InfoDetails title="Add signer(s):">
      {newSetup.owners.map((owner) => (
        <EthHashInfo key={owner.value} address={owner.value} shortAddress={false} showCopyButton hasExplorer />
      ))}

      <div>
        <Typography variant="paragraph-bold" className="mb-2">
          Required confirmations for new transactions:
        </Typography>
        <Typography>
          {newSetup.threshold} out of {newSetup.owners.length} owner(s)
        </Typography>
      </div>
    </InfoDetails>
  )
}
