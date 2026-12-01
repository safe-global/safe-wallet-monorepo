import type { ReactElement } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { Spinner } from '@safe-global/views/components/ui/spinner'
import { Typography } from '@safe-global/views/components/ui/typography'

type SpaceAssetsHeaderProps = {
  /** Shows the Export CSV button */
  onExport?: () => void
  isExporting?: boolean
  exportError?: boolean
}

/** The page title, with the export of every Safe account's assets as the page's action */
const SpaceAssetsHeader = ({
  onExport,
  isExporting = false,
  exportError = false,
}: SpaceAssetsHeaderProps): ReactElement => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
    <Typography variant="h2" className="font-bold leading-[1] tracking-tight">
      Assets
    </Typography>
    {onExport && (
      <div className="flex flex-wrap items-center justify-end gap-3">
        {exportError && !isExporting && (
          <Typography variant="paragraph-small" role="alert" className="text-destructive">
            Couldn&apos;t export. Try again.
          </Typography>
        )}
        <Button variant="outline" size="lg" onClick={onExport} disabled={isExporting}>
          {isExporting ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <Download aria-hidden="true" data-icon="inline-start" />
          )}
          Export CSV
        </Button>
      </div>
    )}
  </div>
)

export default SpaceAssetsHeader
