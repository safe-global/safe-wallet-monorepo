import { useContext, type ReactElement } from 'react'
import { useRouter } from 'next/router'
import type { PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import StatusAlert, { type StatusAlertTone } from '@safe-global/views/components/common/StatusAlert'
import ChangeBlockNote from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/ChangeBlockNote'
import { CHANGE_BLOCK_TEXT } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { TxModalContext } from '@/components/tx-flow'
import { useChain } from '@/hooks/useChains'
import { useUrlSpaceId } from '@/hooks/useUrlSpaceId'
import { buildTransactionHref } from '../../../../utils/safeHref'
import { toChangeBlockAction } from '../../AllowlistDrawer/changeBlockAction'
import type { AllowlistChangeBlock } from '../../AllowlistDrawer/resolveState'

const TONE: Record<AllowlistChangeBlock['reason'], StatusAlertTone> = {
  queued: 'warning',
  'guard-queued': 'warning',
  requested: 'warning',
  loading: 'loading',
  failed: 'error',
}

export type ChangeBlockAlertProps = {
  block: AllowlistChangeBlock
  safe: PolicySafe
}

/** Why the setup can't go on with the Safe picked, with the way to the transaction that blocks it. */
const ChangeBlockAlert = ({ block, safe }: ChangeBlockAlertProps): ReactElement => {
  const { setTxFlow } = useContext(TxModalContext)
  const router = useRouter()
  const spaceId = useUrlSpaceId()
  const shortName = useChain(safe.chainId)?.shortName
  const toTransactionTarget = (safeTxHash: string) => {
    const href = buildTransactionHref(shortName, safe.address, safeTxHash, spaceId)
    return (
      href && {
        onClick: () => {
          setTxFlow(undefined)
          router.push(href)
        },
      }
    )
  }

  return (
    <StatusAlert
      tone={TONE[block.reason]}
      description={
        <ChangeBlockNote
          text={CHANGE_BLOCK_TEXT[block.reason]}
          action={toChangeBlockAction(block, toTransactionTarget)}
        />
      }
    />
  )
}

export default ChangeBlockAlert
