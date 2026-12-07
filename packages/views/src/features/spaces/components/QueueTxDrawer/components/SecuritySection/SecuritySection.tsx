import { forwardRef, useEffect, useRef, type ReactElement } from 'react'
import {
  CircleAlert,
  Info,
  ShieldAlert,
  ShieldCheck,
  ShieldEllipsis,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import SafenetLogo from '@safe-global/views/assets/images/safenet/safenet-logo.svg'
import { cn } from '@safe-global/views/utils/cn'
import { blockingIssues, NOT_AVAILABLE } from '../../utils'
import type {
  QueueTxSecurity,
  QueueTxSecurityIssue,
  QueueTxSecurityVerdict,
  QueueTxSeverity,
  SectionsState,
} from '../../types'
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

const ISSUE_STYLES: Record<QueueTxSeverity, { icon: LucideIcon; tone: string }> = {
  critical: { icon: ShieldAlert, tone: 'text-destructive' },
  warning: { icon: TriangleAlert, tone: 'text-warning-strong' },
  info: { icon: CircleAlert, tone: 'text-muted-foreground' },
  ok: { icon: ShieldCheck, tone: 'text-success-strong' },
}

/** The header: the findings when there are any, else what the checks that ran say */
const Verdict = ({
  verdict,
  issues,
}: {
  verdict: QueueTxSecurityVerdict
  issues: QueueTxSecurityIssue[]
}): ReactElement => {
  const blocking = blockingIssues(issues)
  if (blocking.length > 0) {
    const { tone } = ISSUE_STYLES[blocking[0].severity]
    return (
      <span className={cn('flex items-center gap-1 tabular-nums', tone)}>
        <ShieldAlert className="size-3.5" aria-hidden="true" />
        {blocking.length} {blocking.length === 1 ? 'issue' : 'issues'}
      </span>
    )
  }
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

const IssueRow = ({ issue }: { issue: QueueTxSecurityIssue }): ReactElement => {
  const { icon: Icon, tone } = ISSUE_STYLES[issue.severity]
  return (
    <div className="flex gap-3">
      <Icon className={cn('mt-0.5 size-4 shrink-0', tone)} strokeWidth={ICON_STROKE} aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className={cn('text-sm font-medium', blockingIssues([issue]).length > 0 && tone)}>{issue.title}</span>
        <span className="text-xs text-muted-foreground">
          {issue.description}
          {issue.link && (
            <>
              {' '}
              <ExternalLink href={issue.link.href} className="text-xs">
                {issue.link.label}
              </ExternalLink>
            </>
          )}
        </span>
      </div>
    </div>
  )
}

type SecuritySectionProps = {
  security: QueueTxSecurity
  issues: QueueTxSecurityIssue[]
  sections: SectionsState
  /** Bumped by the banner's "Review": opens the section and scrolls to it */
  reviewRequest: number
}

/** The findings first, then the checks. Hypernative and the simulation come from the app; Safenet has no data yet. */
const SecuritySection = forwardRef<HTMLDivElement, SecuritySectionProps>(function SecuritySection(
  { security, issues, sections, reviewRequest },
  ref,
): ReactElement {
  // A critical finding opens the section on its own
  const section = useSectionOpen(
    sections,
    issues.some((issue) => issue.severity === 'critical'),
  )
  const handled = useRef(reviewRequest)
  const { onOpenChange } = section
  useEffect(() => {
    if (handled.current === reviewRequest) return
    handled.current = reviewRequest
    onOpenChange(true)
  }, [reviewRequest, onOpenChange])

  return (
    <div ref={ref} className="scroll-mt-4">
      <PanelSection title="Security" rightNode={<Verdict verdict={security.verdict} issues={issues} />} {...section}>
        {issues.map((issue) => (
          <IssueRow key={issue.id} issue={issue} />
        ))}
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
    </div>
  )
})

export default SecuritySection
