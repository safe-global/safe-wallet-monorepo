import { useContext, useEffect, type ReactElement } from 'react'
import { useRouter } from 'next/router'
import type { Policy } from '@safe-global/views/features/spaces/components/Policies/types'
import StatusAlert, { type StatusAlertTone } from '@safe-global/views/components/common/StatusAlert'
import ChangeBlockNote from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/ChangeBlockNote'
import { CHANGE_BLOCK_TEXT } from '@safe-global/views/features/spaces/components/Policies/AllowlistDrawer/messages'
import { TxModalContext } from '@/components/tx-flow'
import { AppRoutes } from '@/config/routes'
import { useChain } from '@/hooks/useChains'
import { useUrlSpaceId } from '@/hooks/useUrlSpaceId'
import { buildSafeHref } from '../../../../utils/safeHref'
import type { ActiveAllowlistPolicy, AllowlistChangeBlock } from '../../AllowlistDrawer/resolveState'
import { useAllowlistChangeBlock } from '../../hooks/useAllowlistChangeBlock'

const TONE: Record<AllowlistChangeBlock['reason'], StatusAlertTone> = {
  queued: 'warning',
  requested: 'warning',
  loading: 'loading',
  failed: 'error',
}

export type ExistingAllowlistProps = {
  allowlist: ActiveAllowlistPolicy
  policies: readonly Policy[]
  onEditAllowlist?: (policy: ActiveAllowlistPolicy) => void
}

/** Turns the setup into the edit of the allowlist the Safe already has, or says why it can't be edited now. */
const ExistingAllowlist = ({ allowlist, policies, onEditAllowlist }: ExistingAllowlistProps): ReactElement | null => {
  const { setTxFlow } = useContext(TxModalContext)
  const router = useRouter()
  const spaceId = useUrlSpaceId()
  const { chainId, address } = allowlist.safe
  const queueHref = buildSafeHref(AppRoutes.transactions.queue, useChain(chainId)?.shortName, address, spaceId)
  const block = useAllowlistChangeBlock(policies, allowlist)

  useEffect(() => {
    if (!block) {
      onEditAllowlist?.(allowlist)
    }
  }, [block, allowlist, onEditAllowlist])

  if (!block) {
    return null
  }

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
        <ChangeBlockNote
          text={CHANGE_BLOCK_TEXT[block.reason]}
          link={block.reason === 'queued' ? openQueue : undefined}
        />
      }
    />
  )
}

export default ExistingAllowlist
