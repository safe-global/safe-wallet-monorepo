import { useMemo } from 'react'
import type { SpaceReport, SpaceReportAsset, SpaceReportSafe } from '@safe-global/store/gateway/spaceReports'
import type {
  ReportBreakdownLine,
  ReportExportGroup,
  ReportsNowStatus,
  ReportsNowView,
} from '@safe-global/views/features/spaces/components/Reports/types'
import { formatAmountPrecise, formatCurrencyPrecise } from '@safe-global/utils/utils/formatNumber'
import { safeFormatUnits, shortenAddress } from '@safe-global/utils/utils/formatters'
import useChains from '@/hooks/useChains'
import { useSafeNameResolver } from '@/hooks/useAllAddressBooks'
import { reportCsvFileName, type ReportLabels } from '../../utils/reportCsv'

const NO_VALUE = '—'
const QUANTITY_DECIMALS = 6

const asOfDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

type SafeGroup = { address: string; entries: SpaceReportSafe[]; ok: SpaceReportSafe[]; value: number }

type AssetGroup = { key: string; chainId: string; asset: SpaceReportAsset; balance: bigint; value: number | null }

const addValue = (sum: number | null, value: string | null): number | null =>
  value === null ? sum : (sum ?? 0) + Number(value)

const byValueDesc = (a: { value: number | null }, b: { value: number | null }): number =>
  (b.value ?? -Infinity) - (a.value ?? -Infinity)

const assetKey = (chainId: string, asset: SpaceReportAsset): string =>
  [chainId, asset.tokenAddress ?? 'native', ...(asset.kind === 'position' ? [asset.protocol, asset.positionType] : [])]
    .filter(Boolean)
    .join(':')

const positionLabel = (asset: SpaceReportAsset): string | undefined =>
  asset.kind === 'position' ? [asset.protocol, asset.positionType].filter(Boolean).join(' ') : undefined

const groupSafes = (safes: SpaceReportSafe[]): SafeGroup[] => {
  const groups = new Map<string, SpaceReportSafe[]>()
  safes.forEach((safe) => {
    const key = safe.address.toLowerCase()
    groups.set(key, [...(groups.get(key) ?? []), safe])
  })
  return [...groups.values()]
    .map((entries) => {
      const ok = entries.filter((entry) => entry.status === 'ok')
      return {
        address: entries[0].address,
        entries,
        ok,
        value: ok.reduce((sum, entry) => sum + Number(entry.total ?? 0), 0),
      }
    })
    .sort((a, b) => Number(a.ok.length === 0) - Number(b.ok.length === 0) || b.value - a.value)
}

const groupAssets = (safes: SpaceReportSafe[]): AssetGroup[] => {
  const groups = new Map<string, AssetGroup>()
  safes
    .filter((safe) => safe.status === 'ok')
    .forEach((safe) =>
      safe.assets.forEach((asset) => {
        const key = assetKey(safe.chainId, asset)
        const group = groups.get(key)
        groups.set(key, {
          key,
          chainId: safe.chainId,
          asset,
          balance: (group?.balance ?? 0n) + BigInt(asset.balance),
          value: addValue(group?.value ?? null, asset.value),
        })
      }),
    )
  return [...groups.values()].sort(byValueDesc)
}

const toReportView = (report: SpaceReport, labels: ReportLabels, workspaceName: string): ReportsNowView => {
  const money = (value: number | string | null): string =>
    value === null ? NO_VALUE : formatCurrencyPrecise(value, report.currency)
  const quantity = (balance: bigint | string, decimals: number): string =>
    formatAmountPrecise(safeFormatUnits(balance, decimals), QUANTITY_DECIMALS)
  const networks = (entries: SpaceReportSafe[]): string =>
    [...new Set(entries.map((entry) => labels.networkName(entry.chainId)))].join(', ')

  const safeGroups = groupSafes(report.safes)
  const hasAnyRead = report.safes.some((safe) => safe.status === 'ok')
  const unreadCount = safeGroups.filter((group) => group.ok.length < group.entries.length).length
  const total = hasAnyRead ? money(report.total) : NO_VALUE

  const describeSafe = (group: SafeGroup) => {
    const unread = group.entries.filter((entry) => entry.status === 'unavailable')
    const isUnavailable = group.ok.length === 0
    return {
      id: group.address,
      name: labels.safeName(group.entries[0]),
      isUnavailable,
      note: !isUnavailable && unread.length > 0 ? `Could not read ${networks(unread)}` : undefined,
      value: isUnavailable ? NO_VALUE : money(group.value),
    }
  }

  const bySafeAccount = safeGroups.map((group): ReportBreakdownLine => ({
    ...describeSafe(group),
    detail: shortenAddress(group.address),
    network: networks(group.entries),
  }))

  const byAsset = groupAssets(report.safes).map((group): ReportBreakdownLine => ({
    id: group.key,
    name: group.asset.symbol,
    detail: positionLabel(group.asset),
    network: labels.networkName(group.chainId),
    quantity: quantity(group.balance, group.asset.decimals),
    value: money(group.value),
  }))

  const groups = safeGroups.map((group): ReportExportGroup => {
    const { id, name, note, isUnavailable, value } = describeSafe(group)
    return {
      id,
      name,
      note,
      isUnavailable,
      subtotal: value,
      address: shortenAddress(group.address),
      lines: group.ok.flatMap((safe) =>
        safe.assets.map((asset) => ({
          id: assetKey(safe.chainId, asset),
          asset: asset.symbol,
          protocol: positionLabel(asset),
          network: labels.networkName(safe.chainId),
          quantity: quantity(asset.balance, asset.decimals),
          price: money(asset.price),
          value: money(asset.value),
        })),
      ),
    }
  })

  const generatedAt = new Date(report.generatedAt)
  const time = generatedAt.toISOString().slice(11, 16)

  return {
    total,
    totalCopyValue: hasAnyRead ? report.total : undefined,
    asOf: `As of ${time} UTC`,
    unreadNotice:
      unreadCount > 0 ? `${unreadCount} of ${safeGroups.length} Safe accounts could not be read` : undefined,
    bySafeAccount,
    byAsset,
    exportPreview: {
      workspaceName,
      asOf: `As of ${asOfDate.format(generatedAt)}, ${time} UTC`,
      total,
      totalCopyValue: hasAnyRead ? report.total : undefined,
      fileName: reportCsvFileName(workspaceName, report.generatedAt),
      groups,
    },
  }
}

const useReportLabels = (report: SpaceReport | undefined): ReportLabels => {
  const { configs } = useChains()
  const resolveName = useSafeNameResolver()

  return useMemo(() => {
    const chainNames = new Map(configs.map((chain) => [chain.chainId, chain.chainName]))
    const apiNames = new Map<string, string>()
    report?.safes.forEach((safe) => {
      const key = safe.address.toLowerCase()
      if (safe.name && !apiNames.has(key)) apiNames.set(key, safe.name)
    })
    return {
      networkName: (chainId) => chainNames.get(chainId) ?? `Chain ${chainId}`,
      safeName: (safe) =>
        apiNames.get(safe.address.toLowerCase()) ||
        resolveName(safe.address, safe.chainId) ||
        shortenAddress(safe.address),
    }
  }, [configs, resolveName, report])
}

export const useReportView = ({
  report,
  hasError,
  workspaceName,
}: {
  report: SpaceReport | undefined
  hasError: boolean
  workspaceName: string
}): { status: ReportsNowStatus; view?: ReportsNowView; labels: ReportLabels } => {
  const labels = useReportLabels(report)
  const view = useMemo(
    () => (report && report.safes.length > 0 ? toReportView(report, labels, workspaceName) : undefined),
    [report, labels, workspaceName],
  )

  if (report) return { status: view ? 'ready' : 'empty', view, labels }
  return { status: hasError ? 'error' : 'loading', labels }
}
