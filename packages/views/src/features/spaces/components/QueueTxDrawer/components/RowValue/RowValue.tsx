import type { ReactElement, ReactNode } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@safe-global/views/components/ui/avatar'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Skeleton } from '@safe-global/views/components/ui/skeleton'
import { cn } from '@safe-global/views/utils/cn'
import type { QueueTxParty, QueueTxValue } from '../../types'
import { NOT_AVAILABLE, TONE_CLASSES } from '../../utils'

/** `inline` asks for the one-line identity, `tag` for a label beside it */
export type RenderParty = (party: QueueTxParty, options?: { inline?: boolean; tag?: string }) => ReactNode

/** 20px, the size of the party avatars beside it */
const Logo = ({ src, fallback }: { src?: string; fallback: string }): ReactElement => (
  <Avatar size="xs" className="data-[size=xs]:size-5">
    {src && <AvatarImage src={src} alt="" />}
    <AvatarFallback className="text-[10px]">{fallback.slice(0, 1).toUpperCase()}</AvatarFallback>
  </Avatar>
)

/** A row's value, by kind. Parties render through the app, which knows names and explorers. */
const RowValue = ({ value, renderParty }: { value: QueueTxValue; renderParty: RenderParty }): ReactElement => {
  switch (value.kind) {
    case 'text':
      return <span className={cn('break-words', value.tone && TONE_CLASSES[value.tone])}>{value.text}</span>
    case 'mono':
      return <span className="block break-all font-mono text-xs">{value.text}</span>
    case 'party':
      return <>{renderParty(value.party, { inline: value.inline, tag: value.tag })}</>
    case 'token':
      return (
        <span className="flex min-w-0 items-center justify-end gap-2">
          <Logo src={value.logoUri} fallback={value.amount.replace(/[^a-z]/gi, '') || '?'} />
          <span className="min-w-0 truncate">{value.amount}</span>
          {value.detail && <span className="shrink-0 text-xs text-muted-foreground">{value.detail}</span>}
        </span>
      )
    case 'network':
      return (
        <span className="flex min-w-0 items-center justify-end gap-2">
          <Logo src={value.logoUri} fallback={value.name} />
          <span className={cn('min-w-0 truncate', value.tone && TONE_CLASSES[value.tone])}>{value.name}</span>
        </span>
      )
    case 'badge':
      return (
        <span className="flex justify-end">
          <Badge variant={value.variant}>{value.text}</Badge>
        </span>
      )
    case 'code':
      return (
        <span className="flex flex-wrap items-center justify-end gap-1.5">
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">{value.method}</code>
          {value.target && (
            <>
              on <span className="break-all">{value.target}</span>
            </>
          )}
        </span>
      )
    case 'unavailable':
      return <span className="text-muted-foreground">{NOT_AVAILABLE}</span>
    case 'loading':
      return <Skeleton aria-label="Loading" className="ml-auto h-4 w-24" />
  }
}

export default RowValue
