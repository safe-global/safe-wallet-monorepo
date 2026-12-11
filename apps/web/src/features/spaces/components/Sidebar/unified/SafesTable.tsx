import type { ReactElement } from 'react'
import Link from 'next/link'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { Card, CardContent } from '@safe-global/views/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@safe-global/views/components/ui/table'
import { cn } from '@safe-global/views/utils/cn'
import { ChainLogos } from './ChainLogos'
import { getSafeAddress, getSafeSwitcherDetails, shortAddress, type MockSafe } from './fixtures'
import { getShellLink, type ShellPageKey } from './shellPages'
import shellCss from '../styles.module.css'
import type { Shell } from './useShell'

type Severity = 'critical' | 'warning' | 'ok'

type Status = { severity: Severity; label: string; action?: { page: ShellPageKey; label: string } }

const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, warning: 1, ok: 2 }

const DOT: Record<Severity, string> = {
  critical: 'bg-destructive',
  warning: 'bg-warning-strong',
  ok: 'bg-badge-dot-success',
}

/** What's wrong with a Safe, from its signers, plus the one made-up gap the Insights also name. */
const getStatus = (safe: MockSafe, hasNoRecovery: boolean): Status => {
  if (safe.threshold === 1 && safe.owners > 1)
    return {
      severity: 'critical',
      label: 'One signature moves funds',
      action: { page: 'policies', label: 'Fix' },
    }
  if (safe.threshold === safe.owners)
    return {
      severity: 'warning',
      label: "Can't lose a signer",
      action: { page: 'security', label: 'Review' },
    }
  if (hasNoRecovery) return { severity: 'warning', label: 'No recovery', action: { page: 'policies', label: 'Set up' } }
  return { severity: 'ok', label: 'Healthy' }
}

const COLUMN_WIDTHS = ['', 'w-28', 'w-24', 'w-24', 'w-28', 'w-60', 'w-24']

/**
 * Every Safe in the Workspace, what needs attention first, then by value. Signers, pending and status come from data
 * the app already has; the action is the one thing to do next on that Safe.
 */
export const SafesTable = ({ shell }: { shell: Shell }): ReactElement => {
  const { safes } = shell.workspace
  const total = safes.reduce((sum, safe) => sum + (Number.isFinite(safe.balance) ? safe.balance : 0), 0)
  const linkTo = (page: ShellPageKey, safe: string) => {
    const link = getShellLink(page, { ...shell.context, safe })
    return link.kind === 'pickSafe' ? undefined : link.href
  }
  const rows = safes
    .map((safe, index) => {
      const details = getSafeSwitcherDetails(safe, shell.workspace.context === 'accounts')
      return { safe, details, status: getStatus(safe, index === 1) }
    })
    .sort(
      (a, b) =>
        SEVERITY_ORDER[a.status.severity] - SEVERITY_ORDER[b.status.severity] ||
        b.details.pending - a.details.pending ||
        b.safe.balance - a.safe.balance,
    )

  return (
    <Card radius="xl" size="none" bordered className={shellCss.surfaceCard}>
      <CardContent>
        <Table aria-label="Safes" variant="panel" className="table-fixed min-w-[960px] [&_td]:px-4 [&_th]:px-4">
          <colgroup>
            {COLUMN_WIDTHS.map((width, index) => (
              <col key={index} className={width || undefined} />
            ))}
          </colgroup>
          <TableHeader>
            <TableRow data-no-hover>
              <TableHead className="text-xs text-muted-foreground">
                Safes
                <Badge variant="subtle" className="ml-2">
                  {safes.length}
                </Badge>
              </TableHead>
              <TableHead className="text-xs text-muted-foreground">Value</TableHead>
              <TableHead className="text-xs text-muted-foreground">Signers</TableHead>
              <TableHead className="text-xs text-muted-foreground">Networks</TableHead>
              <TableHead className="text-xs text-muted-foreground">Pending</TableHead>
              <TableHead className="text-xs text-muted-foreground">Status</TableHead>
              <TableHead>
                <span className="sr-only">Action</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ safe, details, status }) => {
              const overview = linkTo('overview', safe.safe)
              const pending = linkTo('transactions', safe.safe)
              const action = status.action
                ? { href: linkTo(status.action.page, safe.safe), label: status.action.label }
                : details.pending > 0
                  ? { href: pending, label: 'Review' }
                  : { href: overview, label: 'Open' }
              const share = total ? Math.round((safe.balance / total) * 100) : 0
              return (
                <TableRow key={safe.safe} data-testid="unified-safes-table-row">
                  <TableCell>
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="shrink-0">
                        <Identicon address={getSafeAddress(safe.safe)} size={32} />
                      </span>
                      <div className="flex min-w-0 flex-col">
                        {overview ? (
                          <Link href={overview} className="truncate font-medium text-foreground hover:underline">
                            {safe.name}
                          </Link>
                        ) : (
                          <span className="truncate font-medium text-foreground">{safe.name}</span>
                        )}
                        <span className="truncate text-xs text-muted-foreground">{shortAddress(safe.safe)}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-col gap-0.5 tabular-nums">
                      <span className="font-semibold">
                        {new Intl.NumberFormat('en-US', {
                          style: 'currency',
                          currency: 'USD',
                          notation: 'compact',
                          maximumFractionDigits: 1,
                        }).format(safe.balance)}
                      </span>
                      <span className="text-xs text-muted-foreground">{share}% of total</span>
                    </span>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {safe.threshold} of {safe.owners}
                  </TableCell>
                  <TableCell>
                    <ChainLogos chainIds={details.chainIds} />
                  </TableCell>
                  <TableCell>
                    {details.pending > 0 && pending ? (
                      <Link href={pending} className="text-sm hover:underline">
                        <Badge variant="warning">{details.pending} to sign</Badge>
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="flex min-w-0 items-center gap-2">
                      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', DOT[status.severity])} />
                      <span className={cn('truncate text-sm', status.severity === 'ok' && 'text-muted-foreground')}>
                        {status.label}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    {action.href && (
                      <Button
                        variant="outline"
                        size="xs"
                        nativeButton={false}
                        render={<Link href={action.href} aria-label={`${action.label} ${safe.name}`} />}
                      >
                        {action.label}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
