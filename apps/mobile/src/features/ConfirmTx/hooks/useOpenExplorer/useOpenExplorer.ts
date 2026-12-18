import { useAppSelector } from '@/src/store/hooks'
import { useDefinedActiveSafe } from '@/src/store/hooks/activeSafe'
import type { RootState } from '@/src/store'
import { selectChainById } from '@/src/store/chains'
import { getExplorerLink } from '@safe-global/utils/utils/gateway'
import { Linking } from 'react-native'

function useOpenExplorer(address: string, chainId?: string) {
  const activeSafe = useDefinedActiveSafe()
  const chain = useAppSelector((state: RootState) => selectChainById(state, chainId ?? activeSafe.chainId))

  const viewOnExplorer = () => {
    if (!chain?.blockExplorerUriTemplate) {
      return
    }
    const link = getExplorerLink(address, chain.blockExplorerUriTemplate)
    Linking.openURL(link.href)
  }

  return viewOnExplorer
}

export default useOpenExplorer
