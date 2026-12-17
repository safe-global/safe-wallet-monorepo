import { useEffect, useRef, type ReactElement } from 'react'
import { ShieldAlert, ShieldCheck, ShieldEllipsis, type LucideIcon } from 'lucide-react'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { ICON_STROKE } from '@safe-global/views/components/common/iconStroke'
import { maybePlural } from '@safe-global/utils/utils/formatters'
import { cn } from '@safe-global/views/utils/cn'
import { SEVERITY_STYLES } from '../../utils'
import type { QueueTxSecurity, QueueTxSecurityIssue, QueueTxSecurityVerdict, SectionsState } from '../../types'
import { PanelRow, PanelSection } from '../Panel/Panel'
import { useSectionOpen } from '../Panel/useSectionOpen'

const VERDICTS: Record<QueueTxSecurityVerdict['state'], { icon: LucideIcon; tone: string }> = {
  issues: { icon: ShieldAlert, tone: 'text-warning-strong' },
  checking: { icon: ShieldEllipsis, tone: 'text-muted-foreground' },
  passed: { icon: ShieldCheck, tone: 'text-success-strong' },
  partial: { icon: ShieldEllipsis, tone: 'text-muted-foreground' },
  notRun: { icon: ShieldEllipsis, tone: 'text-muted-foreground' },
}

const Verdict = ({
  verdict,
  issues,
}: {
  verdict: QueueTxSecurityVerdict
  issues: QueueTxSecurityIssue[]
}): ReactElement => {
  const blocking = issues.filter((issue) => issue.blocking)
  const { icon: Icon, tone } =
    blocking.length > 0
      ? { icon: ShieldAlert, tone: SEVERITY_STYLES[blocking[0].severity].tone }
      : VERDICTS[verdict.state]
  return (
    <span className={cn('flex items-center gap-1 tabular-nums', tone)}>
      <Icon className="size-3.5" aria-hidden="true" />
      {blocking.length > 0 ? `${blocking.length} issue${maybePlural(blocking.length)}` : verdict.label}
    </span>
  )
}

const IssueRow = ({ issue }: { issue: QueueTxSecurityIssue }): ReactElement => {
  const { icon: Icon, tone } = SEVERITY_STYLES[issue.severity]
  return (
    <div className="flex gap-3">
      <Icon className={cn('mt-0.5 size-4 shrink-0', tone)} strokeWidth={ICON_STROKE} aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className={cn('text-sm font-medium', issue.blocking && tone)}>{issue.title}</span>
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
  /** Also opens when it turns true later, as the details load */
  openOnItsOwn: boolean
  sections: SectionsState
  /** Bumped by the banner: opens the section and scrolls to it */
  reviewRequest: number
}

const SecuritySection = ({
  security,
  issues,
  openOnItsOwn,
  sections,
  reviewRequest,
}: SecuritySectionProps): ReactElement => {
  const { open, onOpenChange } = useSectionOpen(sections, openOnItsOwn)
  const rootRef = useRef<HTMLDivElement>(null)
  const seen = useRef({ reviewRequest, openOnItsOwn })

  useEffect(() => {
    const reviewed = seen.current.reviewRequest !== reviewRequest
    const turnedOpen = openOnItsOwn && !seen.current.openOnItsOwn
    seen.current = { reviewRequest, openOnItsOwn }
    if (reviewed || turnedOpen) {
      onOpenChange(true)
    }
    if (reviewed) {
      rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [reviewRequest, openOnItsOwn, onOpenChange])

  return (
    <div ref={rootRef} className="scroll-mt-4">
      <PanelSection
        title="Security"
        rightNode={<Verdict verdict={security.verdict} issues={issues} />}
        open={open}
        onOpenChange={onOpenChange}
      >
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
      </PanelSection>
    </div>
  )
}

export default SecuritySection
