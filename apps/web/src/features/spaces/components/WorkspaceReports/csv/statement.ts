import type { HoldingDto, ReportStatementDto, StatementSafeDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { Chain } from '@safe-global/store/gateway/AUTO_GENERATED/chains'
import type { BalanceStatement, StatementGroup } from '@safe-global/views/features/spaces/components/Reports/types'
import { statementAsOf } from '@safe-global/views/features/spaces/components/Reports/copy'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import { toChainInfos } from '../../../utils'
import { formatQuantity } from '../money'
import { moneyOrDash, NOW, periodLabel } from '../reportRows'
import { groupByAddress, safeKey, subtotalOf } from '../safeGroups'
import type { ReportCsvRow } from './reportCsv'

const UTC_TIME = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const UTC_DATE = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })

const asOfOf = (statement: ReportStatementDto): string => {
  const capturedAt = new Date(statement.capturedAt)
  return statementAsOf(periodLabel(statement.period), UTC_TIME.format(capturedAt), UTC_DATE.format(capturedAt))
}

const slugOf = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const fileNameOf = (workspaceName: string, statement: ReportStatementDto): string => {
  const date = statement.period === NOW ? statement.capturedAt.slice(0, 10) : statement.periodEnd
  return `safe-balances_${slugOf(workspaceName) || 'workspace'}_${date}.csv`
}

const networkNameOf = (chainId: string, configs: Chain[]): string => toChainInfos([chainId], configs)[0].chainName

const toGroup = (entries: StatementSafeDto[], configs: Chain[], currency: string): StatementGroup => {
  const [first] = entries
  const { total, isUnavailable, isPartial } = subtotalOf(entries)
  return {
    id: safeKey(first.address),
    name: first.name ?? shortenAddress(first.address),
    address: shortenAddress(first.address),
    subtotal: moneyOrDash(total, currency),
    isUnavailable,
    isPartial,
    lines: entries.flatMap((entry) =>
      entry.holdings.map((holding) => ({
        id: `${entry.chainId}|${holding.tokenAddress ?? holding.symbol}|${holding.type}|${holding.protocol ?? ''}`,
        asset: holding.symbol,
        protocol: holding.protocol ?? undefined,
        network: networkNameOf(entry.chainId, configs),
        quantity: formatQuantity(holding.quantity),
        price: moneyOrDash(holding.price, currency),
        balance: moneyOrDash(holding.value, currency),
      })),
    ),
  }
}

/** The statement dialog of a period: a group per Safe account with a line per holding on each network. */
export const toBalanceStatement = (
  statement: ReportStatementDto,
  workspaceName: string,
  configs: Chain[],
): BalanceStatement => ({
  workspaceName,
  asOf: asOfOf(statement),
  total: moneyOrDash(statement.total, statement.fiatCode),
  totalCopyValue: statement.total ?? '',
  fileName: fileNameOf(workspaceName, statement),
  groups: groupByAddress(statement.safes).map((entries) => toGroup(entries, configs, statement.fiatCode)),
})

const EMPTY_HOLDING: Pick<
  ReportCsvRow,
  'type' | 'protocol' | 'asset_symbol' | 'asset_name' | 'token_address' | 'quantity' | 'price' | 'value'
> = { type: '', protocol: '', asset_symbol: '', asset_name: '', token_address: '', quantity: '', price: '', value: '' }

const holdingCells = (holding: HoldingDto): typeof EMPTY_HOLDING => ({
  type: holding.type,
  protocol: holding.protocol ?? '',
  asset_symbol: holding.symbol,
  asset_name: holding.name,
  token_address: holding.tokenAddress ?? '',
  quantity: holding.quantity,
  price: holding.price ?? '',
  value: holding.value ?? '',
})

/** A CSV row per holding, with the API's decimal strings as they are; a Safe account without holdings keeps one row. */
export const toCsvRows = (statement: ReportStatementDto, configs: Chain[]): ReportCsvRow[] =>
  statement.safes.flatMap((safe) => {
    const safeCells = {
      as_of_utc: statement.capturedAt,
      safe_name: safe.name ?? '',
      safe_address: safe.address,
      network: networkNameOf(safe.chainId, configs),
      chain_id: safe.chainId,
      currency: statement.fiatCode,
      status: safe.status,
    }
    return safe.holdings.length === 0
      ? [{ ...safeCells, ...EMPTY_HOLDING }]
      : safe.holdings.map((holding) => ({ ...safeCells, ...holdingCells(holding) }))
  })
