import { useContext, type ReactElement } from 'react'
import { useRouter } from 'next/router'
import type { PolicySafe } from '@safe-global/views/features/spaces/components/Policies/types'
import StatusAlert, { type StatusAlertTone } from '@safe-global/views/components/common/StatusAlert'
import ChangeBlockNote from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/ChangeBlockNote'
import { CHANGE_BLOCK_TEXT } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { TxModalContext } from '@/components/tx-flow'
import { AppRoutes } from '@/config/routes'
import { useChain } from '@/hooks/useChains'
import { useUrlSpaceId } from '@/hooks/useUrlSpaceId'
import { buildSafeHref } from '../../../../utils/safeHref'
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

/** Why the setup can't go on with the Safe picked, with the way to its queue. */
const ChangeBlockAlert = ({ block, safe }: ChangeBlockAlertProps): ReactElement => {
  const { setTxFlow } = useContext(TxModalContext)
  const router = useRouter()
  const spaceId = useUrlSpaceId()
  const queueHref = buildSafeHref(
    AppRoutes.transactions.queue,
    useChain(safe.chainId)?.shortName,
    safe.address,
    spaceId,
  )
  const openQueue = queueHref && {
    onClick: () => {
      setTxFlow(undefined)
      router.push(queueHref)
    },
  }

  return (
    <StatusAlert
      tone={TONE[block.reason]}
      description={
        <ChangeBlockNote text={CHANGE_BLOCK_TEXT[block.reason]} action={toChangeBlockAction(block, openQueue)} />
      }
    />
  )
}

export default ChangeBlockAlert
