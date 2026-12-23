import type { ReactElement } from 'react'
import { ArrowUpRight, LockKeyhole } from 'lucide-react'
import ProChip from '@safe-global/views/assets/images/safe-pro/pro-chip.svg'
import { Button } from '@safe-global/views/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@safe-global/views/components/ui/popover'
import { Typography } from '@safe-global/views/components/ui/typography'

export type ProTagProps = {
  /** What Safe Pro gives here, the card's heading */
  title: string
  /** Where "Try for free" goes, opened in a new tab so a transaction in progress stays open */
  href: string
  onUpgradeClick?: () => void
}

/** The locked PRO pill alone, for a Pro feature with no offer to make */
export const ProPill = (): ReactElement => (
  // Static colours: the chip's letters are dark in both themes
  <span
    role="img"
    aria-label="Safe Pro"
    className="inline-flex h-5 shrink-0 items-center rounded-[5px] bg-[color-mix(in_srgb,var(--color-static-main)_17%,var(--color-static-primary))] pl-1.5 transition-colors group-hover/pro:bg-[color-mix(in_srgb,var(--color-static-text-brand)_50%,var(--color-static-primary))] group-data-[popup-open]/pro:bg-[color-mix(in_srgb,var(--color-static-text-brand)_50%,var(--color-static-primary))] [&_rect]:fill-transparent"
  >
    <LockKeyhole aria-hidden className="size-3 text-[var(--color-static-light)]" />
    <ProChip aria-hidden className="-ml-0.5 h-5 w-[30px]" />
  </span>
)

/** A feature that needs Safe Pro: a locked PRO pill whose card offers the free trial */
const ProTag = ({ title, href, onUpgradeClick }: ProTagProps): ReactElement => (
  // A popover, not a hover card, so a tap, a click or Enter opens it too and focus can move into it
  <Popover>
    <PopoverTrigger
      openOnHover
      delay={100}
      data-testid="pro-tag"
      className="group/pro inline-flex shrink-0 cursor-pointer rounded-[5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <ProPill />
    </PopoverTrigger>
    <PopoverContent side="bottom" align="center" className="flex w-72 flex-col gap-3 rounded-2xl p-4">
      <PopoverHeader>
        <PopoverTitle className="font-semibold" render={<Typography variant="paragraph-small-bold" />}>
          {title}
        </PopoverTitle>
        <PopoverDescription render={<Typography variant="paragraph-small" color="muted" />}>
          Start a 14-day Safe Pro trial. No card needed.
        </PopoverDescription>
      </PopoverHeader>
      <Button
        className="w-full"
        render={<a href={href} target="_blank" rel="noopener noreferrer" />}
        onClick={onUpgradeClick}
      >
        Try for free
        <ArrowUpRight data-icon="inline-end" className="text-badge-dot-success" />
      </Button>
    </PopoverContent>
  </Popover>
)

export default ProTag
