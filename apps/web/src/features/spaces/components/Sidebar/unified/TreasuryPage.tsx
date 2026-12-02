import { useState, type ReactElement } from 'react'
import Link from 'next/link'
import { Button } from '@safe-global/views/components/ui/button'
import TokenIcon from '@/components/common/TokenIcon'
import { formatSafeCount } from './fixtures'
import { MoneyPageHeader } from './AssetsPage'
import { formatApy, useSafeHoldings, useWorkspaceHoldings, type Holding } from './holdings'
import { PAGE_MAIN_CLASS, Panel, Row, Section, usd } from './HomePages'
import { getShellLink } from './shellPages'
import { COLUMN_SPLIT, ShareBar, Stat, StatCard } from './StatCard'
import type { Shell } from './useShell'

// Where idle funds could go, by token. Names are real vault types; rates are made up.
const SUGGESTIONS: { symbols: string[]; vault: string; apy: number }[] = [
  { symbols: ['USDC', 'USDT', 'DAI', 'USDS'], vault: 'Steakhouse USDC', apy: 0.054 },
  { symbols: ['ETH', 'WETH'], vault: 'Lido staked ETH', apy: 0.029 },
  { symbols: ['WBTC', 'CBBTC'], vault: 'Aave v3 WBTC', apy: 0.006 },
]

const suggestionFor = (symbol: string) => SUGGESTIONS.find(({ symbols }) => symbols.includes(symbol.toUpperCase()))

const earnHref = (shell: Shell, safe: string) => {
  const link = getShellLink('earn', { ...shell.context, safe })
  return link.kind === 'pickSafe' ? undefined : link.href
}

const ROW_REVEAL =
  'shrink-0 opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-within/row:opacity-100 [@media(hover:none)]:opacity-100'

const STRETCH_PANEL = 'flex flex-1 flex-col'

const PREVIEW_ROWS = 6

/** The first few rows, and a row to show the rest. */
const useShowAll = <T,>(rows: T[]) => {
  const [isShowingAll, setShowingAll] = useState(false)
  const hidden = rows.length - PREVIEW_ROWS
  const more =
    hidden > 0 && !isShowingAll ? (
      <Row>
        <button
          type="button"
          onClick={() => setShowingAll(true)}
          className="cursor-pointer text-sm text-muted-foreground hover:text-foreground"
        >
          Show {hidden} more
        </button>
      </Row>
    ) : null
  return { visible: isShowingAll ? rows : rows.slice(0, PREVIEW_ROWS), more }
}

/** What's deposited and earning, one row per deposit, each with a way to manage it. */
const DepositRows = ({
  shell,
  deposits,
  isAcrossSafes,
}: {
  shell: Shell
  deposits: Holding[]
  isAcrossSafes: boolean
}) => {
  const { visible, more } = useShowAll(deposits)
  return (
    <Panel className={STRETCH_PANEL}>
      {deposits.length === 0 && (
        <Row>
          <span className="text-sm text-muted-foreground">Nothing deposited yet.</span>
        </Row>
      )}
      {visible.map((h) => {
        const href = earnHref(shell, h.safe.safe)
        return (
          <Row key={`${h.safe.safe}-${h.name}`} className="group/row">
            <TokenIcon logoUri={h.logoUri} tokenSymbol={h.symbol} size={24} />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{h.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {h.protocol}
                {isAcrossSafes && ` · ${h.safe.name}`}
              </span>
            </div>
            {href && (
              <span className={ROW_REVEAL}>
                <Button
                  size="2xs"
                  variant="secondary"
                  nativeButton={false}
                  render={<Link href={href} aria-label={`Manage ${h.name} in ${h.safe.name}`} />}
                >
                  Manage
                </Button>
              </span>
            )}
            <div className="flex w-24 shrink-0 flex-col items-end">
              <span className="text-sm font-medium tabular-nums">{usd(h.value)}</span>
              <span className="text-xs text-success-strong tabular-nums">{formatApy(h.apy ?? 0)}</span>
            </div>
          </Row>
        )
      })}
      {more}
    </Panel>
  )
}

/** Tokens sitting idle that a vault takes, with the vault and its rate, and Deposit beside each. */
const IdleRows = ({ shell, idle, isAcrossSafes }: { shell: Shell; idle: Holding[]; isAcrossSafes: boolean }) => {
  const { visible, more } = useShowAll(idle)
  return (
    <Panel className={STRETCH_PANEL}>
      {idle.length === 0 && (
        <Row>
          <span className="text-sm text-muted-foreground">No idle funds a vault takes.</span>
        </Row>
      )}
      {visible.map((h) => {
        const suggestion = suggestionFor(h.symbol)
        const href = earnHref(shell, h.safe.safe)
        return (
          <Row key={`${h.safe.safe}-${h.name}`}>
            <TokenIcon logoUri={h.logoUri} tokenSymbol={h.symbol} size={24} />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">
                {usd(h.value)} {h.symbol}
                {isAcrossSafes && <span className="font-normal text-muted-foreground"> in {h.safe.name}</span>}
              </span>
              {suggestion && (
                <span className="truncate text-xs text-muted-foreground">
                  {suggestion.vault} at <span className="text-success-strong">{formatApy(suggestion.apy)}</span>, about{' '}
                  {usd(h.value * suggestion.apy)} a year
                </span>
              )}
            </div>
            {href && (
              <Button
                size="2xs"
                variant="secondary"
                nativeButton={false}
                render={<Link href={href} aria-label={`Deposit ${h.symbol} from ${h.safe.name}`} />}
              >
                Deposit
              </Button>
            )}
          </Row>
        )
      })}
      {more}
    </Panel>
  )
}

/**
 * Treasury acts: what's earning and at what rate, what's idle and where it could go, with Deposit and Manage on each
 * row. For one Safe, or every Safe in the Workspace.
 */
export const TreasuryPage = ({ shell }: { shell: Shell }): ReactElement => {
  const isAcrossSafes = !shell.safe
  const safeSummary = useSafeHoldings(shell.pickedSafe)
  const workspaceSummary = useWorkspaceHoldings(isAcrossSafes ? shell.workspace.safes : [])
  const { holdings, total, deposited, idle, apy, yearly } = isAcrossSafes ? workspaceSummary : safeSummary
  const deposits = holdings.filter((h) => h.isDeposit).sort((a, b) => b.value - a.value)
  const idleTokens = holdings.filter((h) => !h.isDeposit && suggestionFor(h.symbol)).sort((a, b) => b.value - a.value)
  const couldEarn = idleTokens.reduce((sum, h) => sum + h.value * (suggestionFor(h.symbol)?.apy ?? 0), 0)
  const firstIdle = idleTokens[0]
  const depositHref = !isAcrossSafes && firstIdle ? earnHref(shell, firstIdle.safe.safe) : undefined

  return (
    <main className={PAGE_MAIN_CLASS} data-testid="unified-treasury-page">
      <MoneyPageHeader
        shell={shell}
        title="Treasury"
        subtitle={
          isAcrossSafes
            ? `What earns and what sits idle across ${formatSafeCount(shell.workspace.safes.length)}`
            : undefined
        }
      />

      <StatCard>
        <Stat
          label="Total"
          value={usd(total)}
          caption={isAcrossSafes ? formatSafeCount(shell.workspace.safes.length) : 'In this Safe'}
          testId="unified-treasury-total"
        />
        <Stat
          label="Earning"
          value={
            <>
              {usd(deposited)} <span className="text-sm font-normal text-muted-foreground">at {formatApy(apy)}</span>
            </>
          }
          bar={<ShareBar share={total ? deposited / total : 0} label="earning" />}
          caption={`${deposits.length} deposits`}
          className={COLUMN_SPLIT[1]}
          testId="unified-treasury-earning"
        />
        <Stat
          label="Idle"
          action={
            depositHref && (
              <Button
                size="2xs"
                variant="secondary"
                nativeButton={false}
                render={<Link href={depositHref} aria-label="Deposit idle funds" />}
              >
                Deposit
              </Button>
            )
          }
          value={usd(idle)}
          caption={couldEarn > 0 ? `Could earn about ${usd(couldEarn)} a year` : 'Nothing a vault takes'}
          className={COLUMN_SPLIT[2]}
          testId="unified-treasury-idle"
        />
        <Stat
          label="Yearly yield"
          value={`~${usd(yearly)}`}
          caption={`About ${usd(yearly / 12)} a month at today's rates`}
          className={COLUMN_SPLIT[3]}
          testId="unified-treasury-yield"
        />
      </StatCard>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Deposits" count={deposits.length}>
          <DepositRows shell={shell} deposits={deposits} isAcrossSafes={isAcrossSafes} />
        </Section>
        <Section title="Idle" count={idleTokens.length}>
          <IdleRows shell={shell} idle={idleTokens} isAcrossSafes={isAcrossSafes} />
        </Section>
      </div>
    </main>
  )
}
