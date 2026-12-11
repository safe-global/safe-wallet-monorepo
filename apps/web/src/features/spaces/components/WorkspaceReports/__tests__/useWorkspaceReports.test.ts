import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { act, renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import type {
  ReportDto,
  ReportSummaryDto,
  ReportsDto,
  SafeBreakdownDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { useWorkspaceReports } from '../useWorkspaceReports'

jest.mock('@/hooks/useChains', () => ({
  __esModule: true,
  default: () => ({ configs: [] }),
  useHasFeature: () => true,
}))

const SPACE_ID = faker.string.uuid()
const REPORTS_URL = `${GATEWAY_URL}/v1/spaces/${SPACE_ID}/reports`

const summary = (overrides: Partial<ReportSummaryDto> = {}): ReportSummaryDto => ({
  period: '2026-11',
  periodEnd: '2026-11-30',
  state: 'complete',
  fiatCode: 'USD',
  total: '18120334.12',
  safeCount: 2,
  capturedAt: '2026-12-01T00:00:00Z',
  closedAt: '2026-12-01T00:10:00Z',
  previousPeriod: null,
  change: null,
  ...overrides,
})

const nowSummary = (overrides: Partial<ReportSummaryDto> = {}) =>
  summary({ period: 'now', periodEnd: null, closedAt: null, total: '18558546.5', ...overrides })

const safeEntry = (overrides: Partial<SafeBreakdownDto> = {}): SafeBreakdownDto => ({
  chainId: '1',
  address: faker.finance.ethereumAddress(),
  name: faker.lorem.word(),
  status: 'ok',
  source: 'zerion',
  fetchedAt: '2026-12-01T00:01:00Z',
  total: '100',
  change: null,
  ...overrides,
})

const report = (base: ReportSummaryDto, bySafe: SafeBreakdownDto[]): ReportDto => ({
  ...base,
  comparable: false,
  bySafe,
  byNetwork: [],
  byAsset: [],
})

const serveReports = (reports: ReportsDto) => server.use(http.get(REPORTS_URL, () => HttpResponse.json(reports)))

const renderReports = () => renderHook(() => useWorkspaceReports(SPACE_ID))

describe('useWorkspaceReports', () => {
  it('shows the total of Now and a row per month end', async () => {
    serveReports({ now: nowSummary(), periods: [summary()] })

    const { result } = renderReports()

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.total).toBe('$18,558,546.50')
    expect(result.current.totalCopyValue).toBe('18558546.5')
    expect(result.current.rows.map((row) => row.label)).toEqual(['Now', 'End of November 2026'])
    expect(result.current.hasLockedMonthEnds).toBe(false)
  })

  it('notes that past month ends keep the currency they were captured in', async () => {
    serveReports({ now: nowSummary({ fiatCode: 'EUR' }), periods: [summary()] })

    const { result } = renderReports()

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.currency).toBe('EUR')
    expect(result.current.hasLockedMonthEnds).toBe(true)
  })

  it('is locked when the Workspace has no active subscription', async () => {
    server.use(
      http.get(REPORTS_URL, () =>
        HttpResponse.json(
          { code: 'NO_ACTIVE_SUBSCRIPTION', message: 'Workspace has no active subscription', statusCode: 403 },
          { status: 403 },
        ),
      ),
    )

    const { result } = renderReports()

    await waitFor(() => expect(result.current.status).toBe('locked'))
  })

  it('fails on any other error, even one with the subscription message but no code', async () => {
    server.use(
      http.get(REPORTS_URL, () =>
        HttpResponse.json({ message: 'Workspace has no active subscription', statusCode: 403 }, { status: 403 }),
      ),
    )

    const { result } = renderReports()

    await waitFor(() => expect(result.current.status).toBe('failed'))
  })

  it('is empty when the Workspace has no Safe accounts and no month ends', async () => {
    serveReports({ now: nowSummary({ safeCount: 0, total: '0' }), periods: [] })

    const { result } = renderReports()

    await waitFor(() => expect(result.current.status).toBe('empty'))
  })

  it('still shows the past month ends when every Safe account was removed', async () => {
    const monthEnd = summary()
    serveReports({ now: nowSummary({ safeCount: 0, total: '0' }), periods: [monthEnd] })

    const { result } = renderReports()

    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.rows.map((row) => row.id)).toContain(monthEnd.period)
  })

  it('loads the breakdown of the month end that is opened', async () => {
    const monthEnd = summary()
    serveReports({ now: nowSummary(), periods: [monthEnd] })
    server.use(
      http.get(`${REPORTS_URL}/2026-11`, () =>
        HttpResponse.json(report(monthEnd, [safeEntry({ total: '0.1' }), safeEntry({ total: '0.2' })])),
      ),
    )
    const { result } = renderReports()
    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => result.current.onToggleRow('2026-11'))

    await waitFor(() => expect(result.current.rows[1].bySafeAccount).toHaveLength(2))
    expect(result.current.rows[1].bySafeAccount.map((line) => line.balance)).toEqual(['$0.10', '$0.20'])
    expect(result.current.loadingRowId).toBeUndefined()
  })

  it('says so when the breakdown cannot be loaded', async () => {
    serveReports({ now: nowSummary(), periods: [summary()] })
    server.use(http.get(`${REPORTS_URL}/2026-11`, () => HttpResponse.json({}, { status: 500 })))
    const { result } = renderReports()
    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => result.current.onToggleRow('2026-11'))

    await waitFor(() => expect(result.current.isBreakdownFailed).toBe(true))
  })

  it('counts the Safe accounts that Now could not read', async () => {
    const now = nowSummary({ state: 'incomplete', safeCount: 2 })
    const unread = safeEntry({ status: 'unavailable', total: null })
    serveReports({ now, periods: [] })
    server.use(
      http.get(`${REPORTS_URL}/now`, () =>
        HttpResponse.json(report(now, [safeEntry(), unread, { ...unread, chainId: '10' }])),
      ),
    )

    const { result } = renderReports()

    await waitFor(() => expect(result.current.unread).toEqual({ count: 1, total: 2 }))
  })

  it('keeps the report and says so when a refetch hits the rate limit', async () => {
    let isLimited = false
    server.use(
      http.get(REPORTS_URL, () =>
        isLimited
          ? HttpResponse.json({ message: 'Too many requests', statusCode: 429 }, { status: 429 })
          : HttpResponse.json({ now: nowSummary(), periods: [summary()] }),
      ),
    )
    const { result } = renderReports()
    await waitFor(() => expect(result.current.status).toBe('ready'))

    isLimited = true
    act(() => {
      result.current.onReload()
    })

    await waitFor(() => expect(result.current.refreshError).toBe('rateLimited'))
    expect(result.current.status).toBe('ready')
    expect(result.current.total).toBe('$18,558,546.50')
    expect(result.current.rows).toHaveLength(2)
  })

  it('says the limit is reached when the first load hits the rate limit', async () => {
    server.use(http.get(REPORTS_URL, () => HttpResponse.json({ statusCode: 429 }, { status: 429 })))

    const { result } = renderReports()

    await waitFor(() => expect(result.current.status).toBe('rateLimited'))
    expect(result.current.refreshError).toBeUndefined()
  })
})
