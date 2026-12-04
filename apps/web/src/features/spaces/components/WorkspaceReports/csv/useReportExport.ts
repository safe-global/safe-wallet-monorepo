import { useCallback, useState } from 'react'
import { useSpacesGetOneV1Query } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { BalanceStatement, ReportsError } from '@safe-global/views/features/spaces/components/Reports/types'
import useChains from '@/hooks/useChains'
import { Errors, logError } from '@/services/exceptions'
import { useLazyReportsGetStatementV1Query } from '@/store/api/gateway/workspaceReports'
import { downloadCsv } from '@/utils/downloadCsv'
import { toReportsError } from '../reportErrors'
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

/**
 * Fetches the statement of a period, shows it, and downloads it as CSV.
 *
 * Args:
 *   spaceId: The Workspace whose statements to export.
 *
 * Returns:
 *   The period being exported, why the last export failed, the open statement, and the handlers
 *   of the export. The page is keyed by Workspace, so none of this carries over to another one.
 */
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
        logError(Errors._662, error)
        setExportError(toReportsError(error))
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
