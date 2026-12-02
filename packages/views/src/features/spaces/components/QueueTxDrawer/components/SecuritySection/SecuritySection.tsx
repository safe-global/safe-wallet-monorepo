import type { ReactElement } from 'react'
import { Info, ShieldAlert, ShieldCheck, ShieldEllipsis, type LucideIcon } from 'lucide-react'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import SafenetLogo from '@safe-global/views/assets/images/safenet/safenet-logo.svg'
import { cn } from '@safe-global/views/utils/cn'
import { NOT_AVAILABLE } from '../../utils'
import type { QueueTxSecurity, QueueTxSecurityVerdict, SectionsState } from '../../types'
import { PanelRow, PanelSection, useSectionOpen } from '../Panel'

// Same as SAFENET_DOCS_URL in apps/web features/safenet-checks/statusPresentation.ts, which public/ doesn't export
const SAFENET_DOCS_URL = 'https://docs.safefoundation.org/safenet'

const VERDICTS: Record<QueueTxSecurityVerdict['state'], { icon: LucideIcon; tone: string }> = {
  issues: { icon: ShieldAlert, tone: 'text-warning-strong' },
  checking: { icon: ShieldEllipsis, tone: 'text-muted-foreground' },
  passed: { icon: ShieldCheck, tone: 'text-success-strong' },
  partial: { icon: ShieldEllipsis, tone: 'text-muted-foreground' },
  notRun: { icon: ShieldEllipsis, tone: 'text-muted-foreground' },
}

const Verdict = ({ verdict }: { verdict: QueueTxSecurityVerdict }): ReactElement => {
  const { icon: Icon, tone } = VERDICTS[verdict.state]
  return (
    <span className={cn('flex items-center gap-1 tabular-nums', tone)}>
      <Icon className="size-3.5" aria-hidden="true" />
      {verdict.label}
    </span>
  )
}

const SafenetLabel = (): ReactElement => (
  <span className="flex items-center gap-1.5">
    <SafenetLogo role="img" aria-label="Safenet" className="h-2.5 w-auto text-foreground" />
    <Tooltip>
      <TooltipTrigger
        aria-label="About Safenet"
        className="flex cursor-default text-muted-foreground hover:text-foreground"
      >
        <Info className="size-3.5" strokeWidth={ICON_STROKE} aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent className="max-w-64 whitespace-normal">
        Independent checks by Safenet validators ·{' '}
        <ExternalLink href={SAFENET_DOCS_URL} noIcon className="text-background underline">
          Learn more
        </ExternalLink>
      </TooltipContent>
    </Tooltip>
  </span>
)

/** Hypernative and the simulation come from the app as they are. Safenet has no data source yet. */
const SecuritySection = ({
  security,
  sections,
}: {
  security: QueueTxSecurity
  sections: SectionsState
}): ReactElement => {
  const section = useSectionOpen(sections)
  return (
    <PanelSection title="Security" rightNode={<Verdict verdict={security.verdict} />} {...section}>
      {security.hypernative && (
        <PanelRow label="Hypernative">
          <span className="flex justify-end">{security.hypernative}</span>
        </PanelRow>
      )}
      <PanelRow label="Simulation">
        <span className="flex justify-end">{security.simulation}</span>
      </PanelRow>
      <PanelRow label={<SafenetLabel />}>
        <span className="text-muted-foreground">{NOT_AVAILABLE}</span>
      </PanelRow>
    </PanelSection>
  )
}

export default SecuritySection
