import { ArrowUpRight, Bot, SquareTerminal, type LucideIcon } from 'lucide-react'
import { Button } from '@safe-global/views/components/ui/button'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { Typography } from '@safe-global/views/components/ui/typography'
import { APPS_V1_COPY } from '../copy'

const COPY = APPS_V1_COPY.integrations
type Key = (typeof COPY.items)[number]['key']

const ICONS: Record<Key, LucideIcon> = { cli: SquareTerminal, agents: Bot }
const LINKS: Partial<Record<Key, string>> = { cli: 'https://github.com/safe-global/safe-cli' }

export const NativeIntegrations = () => (
  <section className="flex flex-col gap-3" aria-label={COPY.title} data-testid="native-integrations">
    <Typography variant="paragraph-medium">{COPY.title}</Typography>
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {COPY.items.map(({ key, title, text }) => {
        const Icon = ICONS[key]
        const link = LINKS[key]
        return (
          <li key={key}>
            <Card radius="xl" size="none">
              <CardContent>
                <div className="flex items-center gap-3 p-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted" aria-hidden>
                    <Icon className="size-5 text-muted-foreground" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium text-foreground">{title}</span>
                    <span className="text-sm text-muted-foreground">{text}</span>
                  </span>
                  {link && (
                    <Button
                      variant="ghost"
                      size="sm"
                      render={<a href={link} target="_blank" rel="noopener noreferrer" />}
                      data-testid={`integration-${key}`}
                    >
                      {COPY.learnMore}
                      <ArrowUpRight />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </li>
        )
      })}
    </ul>
  </section>
)
