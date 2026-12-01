import { useCallback, useState } from 'react'
import { useLazySpacesReportsGetNowV1Query } from '@safe-global/store/gateway/spaceReports'
import { useLazySpacesGetOneV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { useSafeNameResolver } from '@/hooks/useAllAddressBooks'
import useChains from '@/hooks/useChains'
import { downloadCsv } from '../utils/addressBookCsv'
import { reportFileName, toReportCsv } from '../utils/reportCsv'

/** Downloads every Safe account, network and asset of the Workspace as a CSV, fetched fresh on each export */
export const useExportWorkspaceReport = (spaceId: string) => {
  const [fetchReport, { isFetching }] = useLazySpacesReportsGetNowV1Query()
  const [fetchSpace] = useLazySpacesGetOneV1Query()
  const { configs } = useChains()
  const getName = useSafeNameResolver()
  const [error, setError] = useState<unknown>()

  const exportReport = useCallback(async () => {
    setError(undefined)
    try {
      const [report, space] = await Promise.all([
        fetchReport({ spaceId }).unwrap(),
        // The name only names the file, so a failed lookup must not fail the export
        fetchSpace({ id: spaceId }, true)
          .unwrap()
          .catch(() => undefined),
      ])
      const csv = toReportCsv(report, {
        getSafeName: (address, chainId) => getName(address, chainId),
        getNetworkName: (chainId) => configs.find((chain) => chain.chainId === chainId)?.chainName,
      })
      downloadCsv(reportFileName(space?.name, report.generatedAt), csv)
    } catch (e) {
      setError(e)
    }
  }, [fetchReport, fetchSpace, spaceId, getName, configs])

  return { exportReport, isExporting: isFetching, error }
}
