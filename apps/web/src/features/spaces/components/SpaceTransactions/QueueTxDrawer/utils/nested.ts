import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import {
  TypeSectionKind,
  type QueueTxNested,
} from '@safe-global/views/features/spaces/components/QueueTxDrawer/variants/types'
import { AppRoutes } from '@/config/routes'
import { withSpaceIdInUrl } from '@/hooks/useUrlSpaceId'
import type { DrawerTxSource, NativeCurrency } from '../types'
import { withAddressBookNames } from './addressBookNames'
import { getFlowRows, getTypeRows } from './summary'
import { getTypeSection } from './typeSection'

/** The transaction a nested Safe approval or execution runs, as far as it has loaded */
export type NestedChild = { state: 'loading' } | { state: 'error' } | { state: 'ready'; details: TransactionDetails }

type NestedContext = {
  chainId: string
  chain?: Chain
  chains: Chain[]
  native?: NativeCurrency
  resolveName: (address: string) => string | undefined
}

/** Maps the original transaction with the drawer's own mappers, so it reads like the drawer's sections */
export const getNestedTx = (child: NestedChild, context: NestedContext): QueueTxNested => {
  if (child.state !== 'ready') {
    return child
  }
  const { details } = child
  const { chainId, chain, chains, native, resolveName } = context
  const source: DrawerTxSource = {
    tx: { id: details.txId, txInfo: details.txInfo, timestamp: 0, txStatus: details.txStatus },
    details,
    detailsLoading: false,
    safeAddress: details.safeAddress,
    chainId,
    chain,
    chains,
  }
  const section = withAddressBookNames(
    getTypeSection(source, { native, expired: false, detailsError: false }),
    resolveName,
  )
  const rows = section.kind === TypeSectionKind.NONE ? [...getFlowRows(source), ...getTypeRows(source, native)] : []
  return { state: 'ready', section, rows }
}

/** The approved transaction's own page, or the child Safe's history for an execution */
export const getNestedTxHref = (args: {
  shortName: string
  childSafe: string
  approvedHash?: string
  spaceId: unknown
}): string => {
  const safe = `${args.shortName}:${args.childSafe}`
  const href = args.approvedHash
    ? `${AppRoutes.transactions.tx}?${new URLSearchParams({ safe, id: args.approvedHash })}`
    : `${AppRoutes.transactions.history}?${new URLSearchParams({ safe })}`
  return withSpaceIdInUrl(href, args.spaceId)
}
