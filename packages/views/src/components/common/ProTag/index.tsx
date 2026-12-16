import type { ReactElement } from 'react'
import { ArrowUpRight, LockKeyhole } from 'lucide-react'
import ProChip from '@safe-global/views/assets/images/safe-pro/pro-chip.svg'
import { Button } from '@safe-global/views/components/ui/button'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@safe-global/views/components/ui/hover-card'
import { Typography } from '@safe-global/views/components/ui/typography'
import { cn } from '@safe-global/views/utils/cn'

export type ProTagProps = {
  /** Where "Try for free" goes, opened in a new tab so a transaction in progress stays open */
  href: string
  onUpgradeClick?: () => void
  className?: string
}

/** A feature that needs Safe Pro: a locked PRO pill whose hover card offers the free trial */
const ProTag = ({ href, onUpgradeClick, className }: ProTagProps): ReactElement => (
  <HoverCard>
    <HoverCardTrigger
      delay={100}
      data-testid="pro-tag"
      render={
        <span
          tabIndex={0}
          aria-label="Safe Pro"
          className={cn('group/pro inline-flex shrink-0 cursor-default rounded-[5px]', className)}
        />
      }
    >
      {/* Static colours: the chip's letters are dark in both themes */}
      <span className="inline-flex h-5 items-center rounded-[5px] bg-[color-mix(in_srgb,var(--color-static-main)_17%,white)] pl-1.5 transition-colors group-hover/pro:bg-mint group-data-[popup-open]/pro:bg-mint [&_rect]:fill-transparent">
        <LockKeyhole aria-hidden className="size-3 text-[var(--color-static-light)]" />
        <ProChip aria-hidden className="-ml-0.5 h-5 w-[30px]" />
      </span>
    </HoverCardTrigger>
    <HoverCardContent side="bottom" align="center" className="flex w-72 flex-col gap-3 rounded-2xl p-4">
      <div className="flex flex-col gap-1">
        <Typography variant="paragraph-small-bold">Not available on the free plan</Typography>
        <Typography variant="paragraph-small" color="muted">
          Try Safe Pro free for 14 days to use this feature.
        </Typography>
      </div>
      <Button
        className="w-full"
        render={<a href={href} target="_blank" rel="noopener noreferrer" />}
        onClick={onUpgradeClick}
      >
        Try for free
        <ArrowUpRight data-icon="inline-end" className="text-badge-dot-success" />
      </Button>
    </HoverCardContent>
  </HoverCard>
)

export default ProTag
