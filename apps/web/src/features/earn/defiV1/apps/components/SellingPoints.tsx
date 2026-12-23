import { Fragment } from 'react'
import { EyeOff, Link2, ShieldCheck, type LucideIcon } from 'lucide-react'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { Separator } from '@safe-global/views/components/ui/separator'
import { Typography } from '@safe-global/views/components/ui/typography'
import { APPS_V1_COPY } from '../copy'

const ICONS: Record<(typeof APPS_V1_COPY.sellingPoints)[number]['key'], LucideIcon> = {
  private: EyeOff,
  safe: ShieldCheck,
  direct: Link2,
}

export const SellingPoints = () => (
  <ul className="grid grid-cols-1 gap-3 md:grid-cols-3" data-testid="apps-selling-points">
    {APPS_V1_COPY.sellingPoints.map(({ key, title, text }) => {
      const Icon = ICONS[key]
      return (
        <li key={key} className="flex">
          <Card radius="xl" size="none" className="w-full">
            <CardContent>
              <div className="flex items-start gap-3 p-4">
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-success-tint"
                  aria-hidden
                >
                  <Icon className="size-4 text-badge-dot-success" />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <Typography variant="paragraph-small-medium">{title}</Typography>
                  <Typography variant="paragraph-small" color="muted">
                    {text}
                  </Typography>
                </span>
              </div>
            </CardContent>
          </Card>
        </li>
      )
    })}
  </ul>
)

export const SellingPointsList = () => (
  <ul className="flex w-full flex-col gap-3 rounded-lg bg-muted p-3" data-testid="app-why-safe">
    {APPS_V1_COPY.sellingPoints.map(({ key, title, text }, index) => {
      const Icon = ICONS[key]
      return (
        <Fragment key={key}>
          {index > 0 && <Separator />}
          <li className="flex items-start gap-3">
            <Icon className="mt-0.5 size-4 shrink-0 text-badge-dot-success" aria-hidden />
            <span className="flex min-w-0 flex-col gap-0.5">
              <Typography variant="paragraph-small-medium">{title}</Typography>
              <Typography variant="paragraph-small" color="muted">
                {text}
              </Typography>
            </span>
          </li>
        </Fragment>
      )
    })}
  </ul>
)
