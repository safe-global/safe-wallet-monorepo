import { useMemo } from 'react'
import type { ReactElement } from 'react'

import AppFrame from '@/components/safe-apps/AppFrame'
import { getEmptySafeApp } from '@/components/safe-apps/utils'
import { useCurrentChain } from '@/hooks/useChains'
import { useDarkMode } from '@/hooks/useDarkMode'
import type { SafeAppDataWithPermissions } from '@safe-global/views/components/safe-apps/types'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import { FEATURES, hasFeature } from '@safe-global/utils/utils/chains'
import { BRIDGE_WIDGET_URL } from '../../public/constants'

// Smart Deposits deliver to a LI.FI deposit address, so the Safe review shows that address as the recipient
const SMART_DEPOSITS = 'smartDeposits'
// denyBridges replaces the iframe's own deny list, so it repeats that list
const DENIED_BRIDGES = [
  'cbridge',
  'celerim',
  'stargateV2',
  'stargateV2Bus',
  'mayan',
  'mayanWH',
  'mayanMCTP',
  SMART_DEPOSITS,
]

export function BridgeWidget(): ReactElement | null {
  const isDarkMode = useDarkMode()
  const chain = useCurrentChain()

  const appData = useMemo((): SafeAppDataWithPermissions | null => {
    if (!chain || !hasFeature(chain, FEATURES.BRIDGE)) {
      return null
    }
    return _getAppData(isDarkMode, chain)
  }, [chain, isDarkMode])

  if (!appData) {
    return null
  }

  return (
    <AppFrame
      appUrl={appData.url}
      allowedFeaturesList="clipboard-read; clipboard-write"
      safeAppFromManifest={appData}
      isNativeEmbed
    />
  )
}

export function _getAppData(isDarkMode: boolean, chain: Chain): SafeAppDataWithPermissions {
  const theme = isDarkMode ? 'dark' : 'light'
  const appUrl = new URL(BRIDGE_WIDGET_URL)
  appUrl.searchParams.set('fromChain', chain.chainId)
  appUrl.searchParams.set('theme', theme)
  appUrl.searchParams.set('denyBridges', DENIED_BRIDGES.join(','))
  appUrl.searchParams.set('denyExchanges', SMART_DEPOSITS)

  return {
    ...getEmptySafeApp(),
    name: 'Bridge',
    iconUrl: isDarkMode ? '/images/common/safe-bridge-dark.svg' : '/images/common/safe-bridge.svg',
    chainIds: [chain.chainId],
    url: appUrl.toString(),
  }
}
