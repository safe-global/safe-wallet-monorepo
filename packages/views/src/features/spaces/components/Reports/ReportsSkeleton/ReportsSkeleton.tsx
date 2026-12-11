import type { ReactElement } from 'react'

import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { TableCell, TableRow } from '@safe-global/views/components/ui/table'

import { SUMMARY_CARD } from '@safe-global/views/features/spaces/components/Reports/BalanceSummaryCard/BalanceSummaryCard'
import { ReportsTableFrame } from '@safe-global/views/features/spaces/components/Reports/ReportsTable/ReportsTable'

const ROWS = ['now', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6']

/** Same footprint as the loaded page: summary card, chart and seven table rows. */
export const ReportsSkeleton = (): ReactElement => (
  <div className="flex flex-col gap-6" aria-busy aria-label="Loading reports">
    <div className={SUMMARY_CARD}>
      <div className="flex flex-col gap-2 pb-3.5">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-8 w-64" />
      </div>
      <Skeleton className="h-28 w-full sm:w-110" />
    </div>
    <ReportsTableFrame>
      {ROWS.map((id) => (
        <TableRow key={id} data-no-hover>
          <TableCell>
            <Skeleton className="h-5 w-40 max-md:w-28" />
          </TableCell>
          <TableCell className="max-md:hidden">
            <Skeleton className="mx-auto h-5 w-6" />
          </TableCell>
          <TableCell className="max-md:hidden">
            <Skeleton className="h-5 w-12" />
          </TableCell>
          <TableCell className="max-md:hidden">
            <Skeleton className="ml-auto h-5 w-36" />
          </TableCell>
          <TableCell>
            <Skeleton className="mr-9 ml-auto h-5 w-28" />
          </TableCell>
          <TableCell>
            <Skeleton className="ml-auto h-8 w-full" />
          </TableCell>
        </TableRow>
      ))}
    </ReportsTableFrame>
  </div>
)
