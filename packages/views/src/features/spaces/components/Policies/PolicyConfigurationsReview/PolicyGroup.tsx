import type { ReactElement, ReactNode } from 'react'
import { Typography } from '@safe-global/views/components/ui/typography'

/** The rules that share one intent, under a heading that names it. */
const PolicyGroup = ({ title, children }: { title: string; children: ReactNode }): ReactElement => (
  <section className="flex flex-col gap-2" data-testid="policy-group">
    <Typography as="h3" variant="paragraph-small-medium" color="muted">
      {title}
    </Typography>
    {children}
  </section>
)

export default PolicyGroup
