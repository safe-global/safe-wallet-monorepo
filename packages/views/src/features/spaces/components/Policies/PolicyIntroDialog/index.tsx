import { useRef, useState, type ReactElement, type ReactNode } from 'react'
import { ArrowRight, Info, type LucideIcon } from 'lucide-react'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import { Button } from '@safe-global/views/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@safe-global/views/components/ui/dialog'
import { Typography } from '@safe-global/views/components/ui/typography'
import AcknowledgementBox, {
  type Acknowledgement,
} from '@safe-global/views/features/spaces/components/Policies/components/AcknowledgementBox'

export interface PolicyIntroExplainer {
  Icon: LucideIcon
  text: string
}

export interface PolicyIntroDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onProceed: () => void
  title: string
  description?: string
  helpArticle?: string
  helpLabel?: string
  explainers: PolicyIntroExplainer[]
  preview: ReactNode
  acknowledgement?: Acknowledgement
  proceedLabel: string
  testId: string
}

const PolicyIntroDialog = ({
  open,
  onOpenChange,
  onProceed,
  title,
  description,
  helpArticle,
  helpLabel,
  explainers,
  preview,
  acknowledgement,
  proceedLabel,
  testId,
}: PolicyIntroDialogProps): ReactElement => {
  const proceedRef = useRef<HTMLButtonElement>(null)
  const [isAcknowledged, setIsAcknowledged] = useState(false)

  const changeOpen = (next: boolean) => {
    if (!next) {
      setIsAcknowledged(false)
    }
    onOpenChange(next)
  }

  const proceed = () => {
    setIsAcknowledged(false)
    onProceed()
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent
        size="xs"
        className="flex max-h-[calc(100dvh-2rem)] flex-col"
        initialFocus={acknowledgement ? false : proceedRef}
        data-testid={testId}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5 text-xl leading-6 font-semibold">
            {title}
            {helpArticle && (
              <ExternalLink
                href={helpArticle}
                noIcon
                aria-label={helpLabel}
                className="flex text-muted-foreground no-underline hover:text-foreground"
              >
                <Info className="size-4 translate-y-px" aria-hidden />
              </ExternalLink>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="flex min-h-0 flex-col gap-5 overflow-y-auto px-5 pb-5">
          {description && (
            <DialogDescription className="text-base leading-6 text-secondary-foreground">
              {description}
            </DialogDescription>
          )}

          {preview}

          <div className="flex flex-col gap-8">
            <ul className={acknowledgement ? 'flex flex-col gap-4' : 'flex flex-col gap-8'}>
              {explainers.map(({ Icon, text }) => (
                <li key={text} className="flex items-center gap-4">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-background-light-hover)]">
                    <Icon className="size-4 text-badge-dot-success" aria-hidden />
                  </div>

                  <Typography variant="paragraph-small" color="muted">
                    {text}
                  </Typography>
                </li>
              ))}
            </ul>

            {acknowledgement && (
              <AcknowledgementBox
                acknowledgement={acknowledgement}
                isAcknowledged={isAcknowledged}
                onAcknowledgedChange={setIsAcknowledged}
              />
            )}

            <Button
              ref={proceedRef}
              className="w-full gap-2"
              disabled={!!acknowledgement && !isAcknowledged}
              onClick={proceed}
            >
              {proceedLabel}
              <ArrowRight className="text-[var(--color-static-text-brand)] dark:text-black" aria-hidden />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default PolicyIntroDialog
