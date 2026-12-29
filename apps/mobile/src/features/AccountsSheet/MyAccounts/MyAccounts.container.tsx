import { useMemo } from 'react'
import type { RenderItemParams } from 'react-native-draggable-flatlist'
import { AccountItem } from '../AccountItem'
import type { SafesSliceItem } from '@/src/store/safesSlice'
import type { Address } from '@/src/types/address'
import { useDispatch, useSelector } from 'react-redux'
import { setActiveSafe } from '@/src/store/activeSafeSlice'
import { getChainsByIds } from '@/src/store/chains'
import type { RootState } from '@/src/store'
import { useDefinedActiveSafe } from '@/src/store/hooks/activeSafe'
import { sumFiatTotals } from '@/src/utils/balance'
import { useSafeKnownChainsOverview } from '@/src/hooks/services/useSafeKnownChainsOverview'

interface MyAccountsContainerProps {
  item: { address: Address; info: SafesSliceItem }
  onClose: () => void
  isDragging?: boolean
  drag?: RenderItemParams<{ address: Address; info: SafesSliceItem }>['drag']
}

export function MyAccountsContainer({ item, isDragging, drag, onClose }: MyAccountsContainerProps) {
  // Refresh balances for this safe on its known chains. Mounts/unmounts with the
  // FlatList row, so the request volume scales with viewport, not library size.
  useSafeKnownChainsOverview(item.address)

  const dispatch = useDispatch()
  const activeSafe = useDefinedActiveSafe()
  const chainsIds = Object.keys(item.info)
  const filteredChains = useSelector((state: RootState) => getChainsByIds(state, chainsIds))

  const handleAccountSelected = () => {
    const chainId = chainsIds[0]

    dispatch(
      setActiveSafe({
        address: item.address,
        chainId,
      }),
    )

    onClose()
  }

  const fiatTotal = useMemo(() => sumFiatTotals(chainsIds.map((id) => item.info[id].fiatTotal)), [chainsIds, item.info])

  return (
    <AccountItem
      drag={drag}
      account={{
        ...item.info[chainsIds[0]],
        fiatTotal,
      }}
      isDragging={isDragging}
      chains={filteredChains}
      onSelect={handleAccountSelected}
      activeAccount={activeSafe.address}
    />
  )
}
