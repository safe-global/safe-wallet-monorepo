import type { ReactElement, ReactNode } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@safe-global/views/components/ui/avatar'
import { Badge } from '@safe-global/views/components/ui/badge'
import ExplorerButton from '@safe-global/views/components/common/ExplorerButton'
import { Progress } from '@safe-global/views/components/ui/progress'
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

const TOKEN_PLACEHOLDER = '/images/common/token-placeholder.svg'

/** A token's 20px logo, or the transaction list's token placeholder when it has none or it fails to load */
export const TokenLogo = ({ src }: { src?: string }): ReactElement => (
  <Avatar size="xs" className="data-[size=xs]:size-5">
    {src && <AvatarImage src={src} alt="" />}
    <AvatarFallback className="bg-transparent" data-testid="token-logo-placeholder">
      <img src={TOKEN_PLACEHOLDER} alt="" className="size-full" />
    </AvatarFallback>
  </Avatar>
)

type ValueKind = QueueTxValue['kind']
type RenderValue<K extends ValueKind> = (
  value: Extract<QueueTxValue, { kind: K }>,
  renderParty: RenderParty,
) => ReactElement

const VALUE_RENDERERS: { [K in ValueKind]: RenderValue<K> } = {
  text: (value) => <span className={cn('break-words', value.tone && TONE_CLASSES[value.tone])}>{value.text}</span>,
  mono: (value) =>
    value.href ? (
      <span className="flex items-center justify-end gap-1">
        <span className="font-mono text-xs">{value.text}</span>
        <ExplorerButton href={value.href} />
      </span>
    ) : (
      <span className="block break-all font-mono text-xs">{value.text}</span>
    ),
  party: (value, renderParty) => <>{renderParty(value.party, { inline: value.inline, tag: value.tag })}</>,
  parties: (value, renderParty) => (
    <span className="flex flex-col gap-2">
      {value.parties.map((party, index) => (
        <span key={`${party.address}-${index}`} className="flex w-full min-w-0 justify-end">
          {renderParty(party)}
        </span>
      ))}
    </span>
  ),
  token: (value) => (
    <span className="flex min-w-0 items-center justify-end gap-2">
      <TokenLogo src={value.logoUri} />
      <span className="min-w-0 truncate">{value.amount}</span>
      {value.detail && <span className="shrink-0 text-xs text-muted-foreground">{value.detail}</span>}
    </span>
  ),
  network: (value) => (
    <span className="flex min-w-0 items-center justify-end gap-2">
      <Logo src={value.logoUri} fallback={value.name} />
      <span className={cn('min-w-0 truncate', value.tone && TONE_CLASSES[value.tone])}>{value.name}</span>
    </span>
  ),
  progress: (value) => (
    <div className="flex items-center justify-end gap-2">
      <Progress
        value={value.percent}
        aria-label={value.text}
        className="w-16"
        indicatorClassName={value.percent >= 100 ? 'bg-success-strong' : 'bg-warning-accent'}
      />
      <span>{value.text}</span>
    </div>
  ),
  badge: (value) => (
    <span className="flex justify-end">
      <Badge variant={value.variant}>{value.text}</Badge>
    </span>
  ),
  code: (value, renderParty) => {
    const method = <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">{value.method}</code>
    if (!value.target) {
      return <span className="flex justify-end">{method}</span>
    }
    return (
      <span className="flex min-w-0 flex-col items-end gap-1">
        <span className="flex h-6 items-center gap-1.5">{method} on</span>
        {renderParty(value.target)}
      </span>
    )
  },
  unavailable: () => <span className="text-muted-foreground">{NOT_AVAILABLE}</span>,
  loading: () => <Skeleton aria-label="Loading" className="ml-auto h-4 w-24" />,
}

/** A row's value, by kind. Parties render through the app, which knows names and explorers. */
const RowValue = ({ value, renderParty }: { value: QueueTxValue; renderParty: RenderParty }): ReactElement =>
  (VALUE_RENDERERS[value.kind] as RenderValue<ValueKind>)(value, renderParty)

export default RowValue
