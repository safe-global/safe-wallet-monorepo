import { useState, type ReactElement, type ReactNode } from 'react'
import Link from 'next/link'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Badge } from '@safe-global/views/components/ui/badge'
import { Button } from '@safe-global/views/components/ui/button'
import { cn } from '@safe-global/views/utils/cn'
import FiatValue from '@/components/common/FiatValue'
import TokenIcon from '@/components/common/TokenIcon'
import { formatSafeCount, getSafeAddress, type MockSafe } from './fixtures'
import { formatApy, summarise, useSafeHoldings, useWorkspaceHoldings, type Holding } from './holdings'
import { PAGE_MAIN_CLASS, Panel, Section, usd } from './HomePages'
import { isSafeInPage } from './scenario'
import { getShellLink, type ShellPageKey } from './shellPages'
import { COLUMN_SPLIT, ShareBar, Stat, StatCard } from './StatCard'
import type { Shell } from './useShell'

const percent = (part: number, total: number): string => (total ? `${Math.round((part / total) * 100)}%` : '0%')

const hrefFor = (shell: Shell, key: ShellPageKey, safe?: string) => {
  const link = getShellLink(key, { ...shell.context, safe: safe ?? shell.context.safe })
  return link.kind === 'pickSafe' ? undefined : link.href
}

/** The page's own title, left out under the Safe header, which already names the Safe and the view. */
export const MoneyPageHeader = ({
  shell,
  title,
  subtitle,
  actions,
}: {
  shell: Shell
  title: string
  subtitle?: string
  actions?: ReactNode
}) =>
  shell.safe && isSafeInPage(shell.scenario) ? null : (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </header>
  )

const DepositTag = ({ holding }: { holding: Holding }): ReactElement | null =>
  holding.isDeposit ? (
    <Badge variant="outline" size="sm">
      {holding.protocol}
      {holding.apy !== undefined && ` · ${formatApy(holding.apy)}`}
    </Badge>
  ) : null

const TABLE_HEAD = 'grid items-center gap-4 border-b border-border px-4 py-2 text-xs text-muted-foreground'
const TABLE_ROW = 'grid items-center gap-4 border-b border-border px-4 py-3 last:border-b-0'

/** One row per asset. Across Safes, the same token in several Safes is one row that says where it sits. */
const AssetRows = ({
  holdings,
  total,
  isAcrossSafes,
}: {
  holdings: Holding[]
  total: number
  isAcrossSafes: boolean
}) => {
  const rows = isAcrossSafes
    ? Object.values(
        holdings.reduce<Record<string, Holding & { safes: MockSafe[] }>>((byAsset, h) => {
          const row = byAsset[h.name] ?? { ...h, value: 0, amount: undefined, safes: [] }
          row.value += h.value
          row.safes.push(h.safe)
          byAsset[h.name] = row
          return byAsset
        }, {}),
      ).sort((a, b) => b.value - a.value)
    : holdings.map((h) => ({ ...h, safes: [h.safe] }))
  const columns = isAcrossSafes
    ? 'grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1fr)_56px]'
    : 'grid-cols-[minmax(0,2fr)_minmax(0,1fr)_56px]'

  return (
    <Panel>
      <div className={cn(TABLE_HEAD, columns)}>
        <span>Asset</span>
        {isAcrossSafes && <span>Held in</span>}
        <span className="text-right">Value</span>
        <span className="text-right">Share</span>
      </div>
      {rows.map((row) => (
        <div key={row.name} className={cn(TABLE_ROW, columns)}>
          <div className="flex min-w-0 items-center gap-3">
            <TokenIcon logoUri={row.logoUri} tokenSymbol={row.symbol} size={24} />
            <div className="flex min-w-0 flex-col">
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-medium">{row.name}</span>
                <DepositTag holding={row} />
              </span>
              <span className="truncate text-xs text-muted-foreground">{row.amount ?? row.symbol}</span>
            </div>
          </div>
          {isAcrossSafes && (
            <span className="truncate text-xs text-muted-foreground">
              {row.safes.length > 2
                ? `${row.safes[0].name}, ${row.safes[1].name} +${row.safes.length - 2}`
                : row.safes.map((s) => s.name).join(', ')}
            </span>
          )}
          <span className="text-right text-sm font-medium tabular-nums">{usd(row.value)}</span>
          <span className="text-right text-xs text-muted-foreground tabular-nums">{percent(row.value, total)}</span>
        </div>
      ))}
    </Panel>
  )
}

/** One row per Safe, biggest first, each opening that Safe's assets. */
const SafeRows = ({ shell, holdings, total }: { shell: Shell; holdings: Holding[]; total: number }) => {
  const safes = shell.workspace.safes
    .map((safe) => ({ safe, ...summarise(holdings.filter((h) => h.safe === safe)) }))
    .sort((a, b) => b.total - a.total)
  const columns = 'grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_56px]'
  return (
    <Panel>
      <div className={cn(TABLE_HEAD, columns)}>
        <span>Safe</span>
        <span>Earning</span>
        <span className="text-right">Value</span>
        <span className="text-right">Share</span>
      </div>
      {safes.map(({ safe, total: safeTotal, deposited, holdings: own }) => {
        const href = hrefFor(shell, 'assets', safe.safe)
        return (
          <div key={safe.safe} className={cn(TABLE_ROW, columns, 'relative hover:bg-muted/50')}>
            <div className="flex min-w-0 items-center gap-3">
              <span className="shrink-0">
                <Identicon address={getSafeAddress(safe.safe)} size={24} />
              </span>
              <div className="flex min-w-0 flex-col">
                {href ? (
                  <Link href={href} className="truncate text-sm font-medium after:absolute after:inset-0">
                    {safe.name}
                  </Link>
                ) : (
                  <span className="truncate text-sm font-medium">{safe.name}</span>
                )}
                <span className="text-xs text-muted-foreground">{own.length} assets</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-16">
                <ShareBar share={safeTotal ? deposited / safeTotal : 0} label="earning" />
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">{percent(deposited, safeTotal)}</span>
            </div>
            <span className="text-right text-sm font-medium tabular-nums">{usd(safeTotal)}</span>
            <span className="text-right text-xs text-muted-foreground tabular-nums">{percent(safeTotal, total)}</span>
          </div>
        )
      })}
    </Panel>
  )
}

const Segments = <T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}): ReactElement => (
  <div role="group" aria-label={label} className="flex w-fit gap-0.5 rounded-[7px] bg-muted p-0.5">
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}
        className={cn(
          'h-6 cursor-pointer rounded-[5px] px-2.5 text-xs whitespace-nowrap transition-colors',
          option.value === value
            ? 'bg-background font-medium text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
)

const ActionLink = ({
  href,
  label,
  children,
}: {
  href?: ReturnType<typeof hrefFor>
  label: string
  children: ReactNode
}) =>
  href ? (
    <Button size="2xs" variant="secondary" nativeButton={false} render={<Link href={href} aria-label={label} />}>
      {children}
    </Button>
  ) : null

type View = 'asset' | 'safe'

/**
 * Assets holds: everything the Safe, or every Safe in the Workspace, owns, deposits included and tagged. Acting on
 * deposits lives in Treasury.
 */
export const AssetsPage = ({ shell }: { shell: Shell }): ReactElement => {
  const isAcrossSafes = !shell.safe
  const safeSummary = useSafeHoldings(shell.pickedSafe)
  const workspaceSummary = useWorkspaceHoldings(isAcrossSafes ? shell.workspace.safes : [])
  const { holdings, total, deposited, idle, apy } = isAcrossSafes ? workspaceSummary : safeSummary
  const [view, setView] = useState<View>('asset')
  const deposits = holdings.filter((h) => h.isDeposit)
  const assetCount = new Set(holdings.map((h) => h.name)).size
  const largest = isAcrossSafes
    ? shell.workspace.safes
        .map((safe) => ({ safe, value: holdings.filter((h) => h.safe === safe).reduce((sum, h) => sum + h.value, 0) }))
        .sort((a, b) => b.value - a.value)[0]
    : undefined
  const top = holdings[0]

  return (
    <main className={PAGE_MAIN_CLASS} data-testid="unified-assets-page">
      <MoneyPageHeader
        shell={shell}
        title="Assets"
        subtitle={isAcrossSafes ? `Everything held across ${formatSafeCount(shell.workspace.safes.length)}` : undefined}
      />

      <StatCard>
        <Stat
          label="Total value"
          value={isAcrossSafes ? usd(total) : <FiatValue value={total} precise />}
          caption={`${assetCount} assets · ${deposits.length} deposits`}
          testId="unified-assets-total"
        />
        <Stat
          label="Held as tokens"
          value={usd(idle)}
          caption={`${percent(idle, total)} of the total`}
          className={COLUMN_SPLIT[1]}
          testId="unified-assets-tokens"
        />
        <Stat
          label="Deposited"
          action={
            <ActionLink href={hrefFor(shell, 'earn')} label="Open Treasury to manage deposits">
              Open Treasury
            </ActionLink>
          }
          value={
            <>
              {usd(deposited)} <span className="text-sm font-normal text-muted-foreground">at {formatApy(apy)}</span>
            </>
          }
          bar={<ShareBar share={total ? deposited / total : 0} label="deposited" />}
          caption={`${deposits.length} deposits earning`}
          className={COLUMN_SPLIT[2]}
          testId="unified-assets-deposited"
        />
        {isAcrossSafes ? (
          <Stat
            label="Safes"
            value={shell.workspace.safes.length}
            caption={largest ? `Largest: ${largest.safe.name}, ${percent(largest.value, total)}` : ''}
            className={COLUMN_SPLIT[3]}
            testId="unified-assets-safes"
          />
        ) : (
          <Stat
            label="Largest holding"
            value={top?.symbol ?? '–'}
            caption={top ? `${usd(top.value)}, ${percent(top.value, total)} of the total` : ''}
            className={COLUMN_SPLIT[3]}
            testId="unified-assets-largest"
          />
        )}
      </StatCard>

      <Section
        title={isAcrossSafes && view === 'safe' ? 'Safes' : 'Assets'}
        count={isAcrossSafes && view === 'safe' ? shell.workspace.safes.length : assetCount}
        action={
          isAcrossSafes && (
            <Segments
              label="Group by"
              options={[
                { value: 'asset', label: 'By asset' },
                { value: 'safe', label: 'By Safe' },
              ]}
              value={view}
              onChange={setView}
            />
          )
        }
      >
        {isAcrossSafes && view === 'safe' ? (
          <SafeRows shell={shell} holdings={holdings} total={total} />
        ) : (
          <AssetRows holdings={holdings} total={total} isAcrossSafes={isAcrossSafes} />
        )}
      </Section>
    </main>
  )
}
