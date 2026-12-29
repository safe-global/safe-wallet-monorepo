import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { createElement } from 'react'
import { act, render, renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import type {
  ReportDto,
  ReportSummaryDto,
  ReportsDto,
  SafeBreakdownDto,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import type { ReportsPageProps } from '@safe-global/views/features/spaces/components/Reports/ReportsPage/ReportsPage'
import { Errors, logError } from '@/services/exceptions'
import { useWorkspaceReports } from '../useWorkspaceReports'

jest.mock('@/services/exceptions', () => ({ ...jest.requireActual('@/services/exceptions'), logError: jest.fn() }))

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

  describe('export', () => {
    beforeEach(() => jest.clearAllMocks())

    const serveStatement = (status = 200, body: object = {}) =>
      server.use(
        http.get(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}`, () =>
          HttpResponse.json({ id: SPACE_ID, name: 'Acme Treasury' }),
        ),
        http.get(`${REPORTS_URL}/2026-11/statement`, () =>
          status === 200
            ? HttpResponse.json({ ...summary(), safes: [{ ...safeEntry({ name: '=HYPERLINK()' }), holdings: [] }] })
            : HttpResponse.json(body, { status }),
        ),
      )

    it('shows the statement of the month end and downloads it as CSV', async () => {
      serveReports({ now: nowSummary(), periods: [summary()] })
      serveStatement()
      const createObjectURL = jest.fn((blob: Blob) => {
        downloaded = blob
        return 'blob:statement'
      })
      let downloaded: Blob | undefined
      Object.assign(window.URL, { createObjectURL, revokeObjectURL: jest.fn() })
      const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
      const { result } = renderReports()
      await waitFor(() => expect(result.current.status).toBe('ready'))

      await act(async () => {
        result.current.onExport('2026-11')
      })
      await waitFor(() => expect(result.current.statement?.workspaceName).toBe('Acme Treasury'))
      act(() => result.current.onDownload())

      expect(result.current.statement?.fileName).toBe('safe-balances_acme-treasury_2026-11-30.csv')
      expect(click).toHaveBeenCalledTimes(1)
      expect(await downloaded?.text()).toContain(`"'=HYPERLINK()"`)
      click.mockRestore()
    })

    it('says the export failed and downloads nothing', async () => {
      serveReports({ now: nowSummary(), periods: [summary()] })
      serveStatement(500)
      const { result } = renderReports()
      await waitFor(() => expect(result.current.status).toBe('ready'))

      await act(async () => {
        result.current.onExport('2026-11')
      })

      await waitFor(() => expect(result.current.exportError).toBe('failed'))
      expect(result.current.statement).toBeUndefined()
      expect(result.current.exportingRowId).toBeUndefined()
      expect(logError).toHaveBeenCalledWith(Errors._663, expect.objectContaining({ status: 500 }))
    })

    it('says the export limit is reached on a 429', async () => {
      serveReports({ now: nowSummary(), periods: [summary()] })
      serveStatement(429)
      const { result } = renderReports()
      await waitFor(() => expect(result.current.status).toBe('ready'))

      await act(async () => {
        result.current.onExport('2026-11')
      })

      await waitFor(() => expect(result.current.exportError).toBe('rateLimited'))
      expect(result.current.statement).toBeUndefined()
      expect(logError).not.toHaveBeenCalled()
    })

    it('logs nothing when the export is refused for a lapsed subscription', async () => {
      serveReports({ now: nowSummary(), periods: [summary()] })
      serveStatement(403, { code: 'NO_ACTIVE_SUBSCRIPTION', message: faker.lorem.sentence(), statusCode: 403 })
      const { result } = renderReports()
      await waitFor(() => expect(result.current.status).toBe('ready'))

      await act(async () => {
        result.current.onExport('2026-11')
      })

      await waitFor(() => expect(result.current.exportError).toBe('failed'))
      expect(logError).not.toHaveBeenCalled()
    })

    describe('when the page switches Workspace (it is keyed by Workspace)', () => {
      const OTHER_SPACE_ID = faker.string.uuid()

      const renderKeyed = () => {
        const current: { props?: ReportsPageProps } = {}
        const Probe = ({ spaceId }: { spaceId: string }) => {
          current.props = useWorkspaceReports(spaceId)
          return null
        }
        const view = render(createElement(Probe, { key: SPACE_ID, spaceId: SPACE_ID }))
        const show = (spaceId: string) => view.rerender(createElement(Probe, { key: spaceId, spaceId }))
        return { current, show }
      }

      beforeEach(() => {
        serveReports({ now: nowSummary(), periods: [summary()] })
        server.use(
          http.get(`${GATEWAY_URL}/v1/spaces/${OTHER_SPACE_ID}/reports`, () =>
            HttpResponse.json({ now: nowSummary(), periods: [] }),
          ),
          http.get(`${GATEWAY_URL}/v1/spaces/${OTHER_SPACE_ID}`, () =>
            HttpResponse.json({ id: OTHER_SPACE_ID, name: 'Other' }),
          ),
        )
      })

      it('shows no statement in B, nor in A again', async () => {
        serveStatement()
        const { current, show } = renderKeyed()
        await waitFor(() => expect(current.props?.status).toBe('ready'))
        await act(async () => {
          current.props?.onExport('2026-11')
        })
        await waitFor(() => expect(current.props?.statement).toBeDefined())

        show(OTHER_SPACE_ID)
        expect(current.props?.statement).toBeUndefined()

        show(SPACE_ID)
        expect(current.props?.statement).toBeUndefined()
        expect(current.props?.exportError).toBeUndefined()
      })

      it('drops an export started in A that resolves once B is open', async () => {
        let release = () => {}
        const released = new Promise<void>((resolve) => (release = resolve))
        server.use(
          http.get(`${REPORTS_URL}/2026-11/statement`, async () => {
            await released
            return HttpResponse.json({ ...summary(), safes: [] })
          }),
        )
        const { current, show } = renderKeyed()
        await waitFor(() => expect(current.props?.status).toBe('ready'))
        act(() => {
          current.props?.onExport('2026-11')
        })
        await waitFor(() => expect(current.props?.exportingRowId).toBe('2026-11'))

        show(OTHER_SPACE_ID)
        await act(async () => {
          release()
          await released
        })

        await waitFor(() => expect(current.props?.status).toBe('ready'))
        expect(current.props?.statement).toBeUndefined()
        expect(current.props?.exportingRowId).toBeUndefined()
      })
    })
  })
})
