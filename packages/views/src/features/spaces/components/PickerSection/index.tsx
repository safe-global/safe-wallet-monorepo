import type { ReactNode } from 'react'
import { Typography } from '@safe-global/views/components/ui/typography'

interface PickerSectionProps {
  title: string
  count: number
  action?: ReactNode
  description?: ReactNode
  children: ReactNode
}

const PickerSection = ({ title, count, action, description, children }: PickerSectionProps) => (
  <section className="flex flex-col gap-2" aria-label={title}>
    <div className="flex flex-col gap-1 px-2">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <Typography as="h3" variant="paragraph-mini-bold" color="muted" className="uppercase tracking-wider">
          {title} · {count}
        </Typography>
        {action}
      </div>
      {description && (
        <Typography variant="paragraph-small" color="muted">
          {description}
        </Typography>
      )}
    </div>
    {children}
  </section>
)

export default PickerSection
