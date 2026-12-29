import { useCallback, useState } from 'react'
import { useSpacesGetOneV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { BalanceStatement, ReportsError } from '@safe-global/views/features/spaces/components/Reports/types'
import useChains from '@/hooks/useChains'
import { Errors, logError } from '@/services/exceptions'
import { useLazyReportsGetStatementV1Query } from '@/store/api/gateway/workspaceReports'
import { downloadCsv } from '../../../utils/downloadCsv'
import { isNoSubscriptionError, toReportsError } from '../reportErrors'
import { toCsv } from './reportCsv'
import { toBalanceStatement, toCsvRows } from './statement'

const FALLBACK_WORKSPACE_NAME = 'Workspace'

type OpenStatement = { statement: BalanceStatement; csv: string }

export type ReportExport = {
  exportingRowId?: string
  exportError?: ReportsError
  statement?: BalanceStatement
  onExport: (period: string) => Promise<void>
  onCloseStatement: () => void
  onDownload: () => void
}

/** Fetches a period's statement, shows it and downloads it as CSV; the page is keyed by Workspace, so nothing carries over. */
export const useReportExport = (spaceId: string): ReportExport => {
  const [fetchStatement] = useLazyReportsGetStatementV1Query()
  const { currentData: space } = useSpacesGetOneV1Query({ id: spaceId })
  const { configs } = useChains()
  const [exportingRowId, setExportingRowId] = useState<string>()
  const [exportError, setExportError] = useState<ReportsError>()
  const [open, setOpen] = useState<OpenStatement>()

  const onExport = useCallback(
    async (period: string) => {
      setExportError(undefined)
      setExportingRowId(period)
      try {
        const statement = await fetchStatement({ spaceId, period }).unwrap()
        setOpen({
          statement: toBalanceStatement(statement, space?.name ?? FALLBACK_WORKSPACE_NAME, configs),
          csv: toCsv(toCsvRows(statement, configs)),
        })
      } catch (error) {
        const reason = toReportsError(error)
        // The rate limit and a lapsed subscription are expected answers, not faults
        if (reason !== 'rateLimited' && !isNoSubscriptionError(error)) {
          logError(Errors._663, error)
        }
        setExportError(reason)
      } finally {
        setExportingRowId(undefined)
      }
    },
    [fetchStatement, spaceId, space?.name, configs],
  )

  return {
    exportingRowId,
    exportError,
    statement: open?.statement,
    onExport,
    onCloseStatement: () => setOpen(undefined),
    onDownload: () => open && downloadCsv(open.statement.fileName, open.csv),
  }
}
