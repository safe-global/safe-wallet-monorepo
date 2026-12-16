import type { ReactElement } from 'react'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@safe-global/views/components/ui/tooltip'
import HypernativeIcon from '@/public/images/hypernative/hypernative-icon.svg'
import { useScenario } from './scenario'

// Production's copy: HnLoginCard on the Safe queue, and the Guard tooltip in the Safe picker.
const LOGGED_IN = 'Logged in to Hypernative'
const LOGGED_OUT = 'Hypernative not connected.'
const GUARD = 'Hypernative Guardian is actively monitoring this account.'

const Icon = (): ReactElement => <HypernativeIcon className="size-3 shrink-0" aria-hidden />

/** Hypernative beside a page title, as production's queue shows it: a line of text, or Log in when you're out. */
export const HypernativeStatus = (): ReactElement => {
  const [{ hypernative }, update] = useScenario()
  if (hypernative === 'out') {
    return (
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        {LOGGED_OUT}
        <Button size="2xs" variant="outline" onClick={() => update({ hypernative: 'in' })}>
          Log in
        </Button>
      </span>
    )
  }
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <HypernativeIcon className="size-4 shrink-0" aria-hidden />
      {LOGGED_IN}
    </span>
  )
}

/**
 * Hypernative as tags beside the Safe's network and signers. The Guard is a fact about the Safe, so it shows
 * everywhere. Login is about you, so it shows where you sign, and logged out it's the one tag you can click.
 */
export const HypernativeTags = ({ showLogin }: { showLogin: boolean }): ReactElement => {
  const [{ hypernative }, update] = useScenario()
  return (
    <>
      {hypernative === 'guard' && (
        <Tooltip delay={300}>
          <TooltipTrigger render={<Badge variant="outline" size="sm" data-testid="unified-hn-guard" />}>
            <Icon />
            Hypernative Guard
          </TooltipTrigger>
          <TooltipContent>{GUARD}</TooltipContent>
        </Tooltip>
      )}
      {showLogin && hypernative !== 'out' && (
        <Tooltip delay={300}>
          <TooltipTrigger render={<Badge variant="outline" size="sm" data-testid="unified-hn-login" />}>
            <Icon />
            Hypernative
          </TooltipTrigger>
          <TooltipContent>{LOGGED_IN}. Transactions are scanned before you sign.</TooltipContent>
        </Tooltip>
      )}
      {showLogin && hypernative === 'out' && (
        <Tooltip delay={300}>
          <TooltipTrigger
            render={
              <Badge
                variant="warning"
                size="sm"
                className="cursor-pointer"
                render={<button type="button" onClick={() => update({ hypernative: 'in' })} />}
                data-testid="unified-hn-login"
              />
            }
          >
            <Icon />
            Hypernative · Log in
          </TooltipTrigger>
          <TooltipContent>{LOGGED_OUT} Log in to scan transactions before you sign.</TooltipContent>
        </Tooltip>
      )}
    </>
  )
}
