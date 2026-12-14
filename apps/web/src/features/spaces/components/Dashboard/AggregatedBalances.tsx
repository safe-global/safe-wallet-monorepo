import { useRouter } from 'next/router'
import { useContext, useCallback, useMemo, useState } from 'react'
import { useAppSelector } from '@/store'
import { selectCurrency } from '@/store/settingsSlice'
import type { SafeItem } from '@safe-global/views/hooks/safes/types'
import useChains, { useChain } from '@/hooks/useChains'
import usePortfolioSummaries from '@/features/portfolio/public/hooks/usePortfolioSummaries'
import { aggregateBalance } from './aggregateBalance'
import { formatCurrencyPrecise } from '@safe-global/utils/utils/formatNumber'
import { AppRoutes } from '@/config/routes'
import { useTxBuilderApp } from '@/hooks/safe-apps/useTxBuilderApp'
import { TxModalContext } from '@/components/tx-flow'
import { TokenTransferFlow } from '@/components/tx-flow/flows/TokenTransferFlow'
import { MoreVertical } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import InlineRetryError from '@safe-global/views/components/common/InlineRetryError'
import { DashboardHeader, DashboardHeaderSkeleton } from '../../public/components/DashboardHeader'
import QrModal from '@/components/common/QrCodeButton/QrModal'
import { useUrlSpaceId, withSpaceId } from '@/hooks/useUrlSpaceId'

const AggregatedBalance = ({
  safeItems,
  safesLoading = false,
  accountsLoading = false,
}: {
  safeItems: SafeItem[]
  safesLoading?: boolean
  accountsLoading?: boolean
}) => {
  const currency = useAppSelector(selectCurrency)
  const router = useRouter()
  const spaceId = useUrlSpaceId()
  const { link: txBuilderLink } = useTxBuilderApp()
  const { setTxFlow } = useContext(TxModalContext)
  const firstSafe = safeItems[0]
  const chain = useChain(firstSafe?.chainId ?? '')
  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false)

  const { configs } = useChains()
  const summaries = usePortfolioSummaries(safeItems)
  const testnetChainIds = useMemo(
    () => new Set(configs.filter((config) => config.isTestnet).map((config) => config.chainId)),
    [configs],
  )
  const aggregatedBalance = aggregateBalance(safeItems, summaries, testnetChainIds)
  const isLoading = safesLoading || summaries.isLoading

  const safeQueryParam = chain && firstSafe ? `${chain.shortName}:${firstSafe.address}` : undefined

  const setActiveSafe = useCallback(async () => {
    if (!safeQueryParam) return
    await router.replace({
      pathname: router.pathname,
      query: { ...router.query, safe: safeQueryParam, chain: chain?.shortName },
    })
  }, [router, safeQueryParam, chain?.shortName])

  const resetActiveSafe = useCallback(async () => {
    await router.replace({
      pathname: router.pathname,
      query: { ...router.query, safe: undefined, chain: undefined },
    })
  }, [router])

  if (isLoading) return <DashboardHeaderSkeleton />

  const isDimmed = safeItems.length === 0 || accountsLoading
  const formattedValue = formatCurrencyPrecise(aggregatedBalance, currency)

  const handleSend = async () => {
    await setActiveSafe()
    setTxFlow(<TokenTransferFlow />, resetActiveSafe, false)
  }

  const handleSwap = () => {
    if (!safeQueryParam) return
    router.push({ pathname: AppRoutes.swap, query: withSpaceId({ safe: safeQueryParam }, spaceId) })
  }

  const handleBuildTransaction = () => {
    if (!safeQueryParam) return
    const query = typeof txBuilderLink.query === 'object' ? txBuilderLink.query : {}
    router.push({ ...txBuilderLink, query: { ...query, safe: safeQueryParam } })
  }

  const handleReceive = async () => {
    if (!safeQueryParam) return
    await setActiveSafe()
    setIsReceiveModalOpen(true)
  }

  const handleReceiveClose = async () => {
    setIsReceiveModalOpen(false)
    await resetActiveSafe()
  }

  return (
    <>
      <div className={isDimmed ? 'opacity-50' : undefined}>
        <DashboardHeader
          value={formattedValue}
          valueError={
            summaries.isError ? (
              <InlineRetryError message="Failed to load the total balance" onRetry={summaries.refetch} />
            ) : undefined
          }
          noAssets={isDimmed}
          onSend={handleSend}
          onReceive={handleReceive}
          onSwap={handleSwap}
          onBuildTransaction={handleBuildTransaction}
          otherActions={
            <Button variant="ghost" size="sm" className="text-muted-foreground">
              <MoreVertical className="size-4 text-foreground" />
              Customize
            </Button>
          }
        />
      </div>
      {isReceiveModalOpen && <QrModal onClose={handleReceiveClose} />}
    </>
  )
}

export default AggregatedBalance
