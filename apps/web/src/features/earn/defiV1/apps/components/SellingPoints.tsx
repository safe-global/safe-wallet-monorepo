import { EyeOff, Link2, ShieldCheck, type LucideIcon } from 'lucide-react'
import { APPS_V1_COPY } from '../copy'

const ICONS: Record<(typeof APPS_V1_COPY.sellingPoints)[number]['key'], LucideIcon> = {
  private: EyeOff,
  safe: ShieldCheck,
  direct: Link2,
}

export const SellingPoints = () => (
  <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground" data-testid="apps-selling-points">
    {APPS_V1_COPY.sellingPoints.map(({ key, text }) => {
      const Icon = ICONS[key]
      return (
        <li key={key} className="flex items-center gap-2">
          <Icon className="size-4 text-badge-dot-success" aria-hidden />
          {text}
        </li>
      )
    })}
  </ul>
)
