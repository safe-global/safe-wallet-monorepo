import type { Transaction } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import useIsExpiredSwap from '@/features/swap/public/hooks/useIsExpiredSwap'
import useIsSafeOwner from '@/hooks/useIsSafeOwner'
import type { SyntheticEvent } from 'react'
import { type ReactElement } from 'react'
import { Button } from '@safe-global/views/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'

import { isSignableBy } from '@/utils/transaction-guards'
import useWallet from '@/hooks/wallets/useWallet'
import Track from '@/components/common/Track'
import { TX_LIST_EVENTS } from '@/services/analytics/events/txList'
import CheckWallet from '@/components/common/CheckWallet'
import { useSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import useSetScopedTxFlow from '@/components/tx-flow/safe-scope/useSetScopedTxFlow'
import { ConfirmTxFlow } from '@/components/tx-flow/flows/ConfirmTxFlow'
import { useNestedSafeOwners } from '@/hooks/useNestedSafeOwners'

const SignTxButton = ({
  txSummary,
  compact = false,
  dense = false,
  label = dense ? 'Sign' : 'Confirm',
  hint,
}: {
  txSummary: Transaction
  compact?: boolean
  // The Space queue table's 24px row action, labelled "Sign" as in its design
  dense?: boolean
  label?: string
  /** Shown in a tooltip while the user can sign */
  hint?: string
}): ReactElement => {
  const setTxFlow = useSetScopedTxFlow()
  const wallet = useWallet()
  const nestedOwners = useNestedSafeOwners()
  const isSafeOwner = useIsSafeOwner()
  const isSignable =
    isSignableBy(txSummary, wallet?.address || '') || nestedOwners?.some((owner) => isSignableBy(txSummary, owner))
  const safeSDK = useSafeSDK()
  const expiredSwap = useIsExpiredSwap(txSummary.txInfo)
  const isDisabled = !isSignable || !safeSDK || expiredSwap

  const onClick = (e: SyntheticEvent) => {
    e.stopPropagation()
    e.preventDefault()
    setTxFlow(<ConfirmTxFlow txSummary={txSummary} />, undefined, false)
  }

  return (
    <CheckWallet>
      {(isOk) => {
        const button = (
          <span>
            <Track {...TX_LIST_EVENTS.CONFIRM}>
              <Button
                onClick={onClick}
                variant={dense ? 'row-hover-primary' : compact ? 'outline' : 'default'}
                disabled={!isOk || isDisabled}
                // Matches ExecuteTxButton — both sit in the same queue row slot, so a different height
                // here would make Confirm and Execute rows inconsistent.
                size={dense ? '2xs' : compact ? 'default' : 'action'}
                className={dense ? 'w-20' : undefined}
              >
                {label}
              </Button>
            </Track>
          </span>
        )

        const tooltip =
          isOk && !isSignable && isSafeOwner
            ? "You've already signed this transaction"
            : isOk && !isDisabled
              ? hint
              : undefined
        return tooltip ? (
          <Tooltip>
            <TooltipTrigger render={button} />
            <TooltipContent>{tooltip}</TooltipContent>
          </Tooltip>
        ) : (
          button
        )
      }}
    </CheckWallet>
  )
}

export default SignTxButton
