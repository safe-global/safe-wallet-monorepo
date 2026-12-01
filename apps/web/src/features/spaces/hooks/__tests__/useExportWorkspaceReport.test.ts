import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { chainBuilder } from '@/tests/builders/chains'
import { spaceBuilder } from '@/tests/builders/space'
import { spaceReportBuilder, spaceReportSafeBuilder } from '@/tests/builders/spaceReport'
import { server } from '@/tests/server'
import { act, renderHook } from '@/tests/test-utils'
import { useExportWorkspaceReport } from '../useExportWorkspaceReport'

jest.mock('../../utils/addressBookCsv', () => ({ downloadCsv: jest.fn() }))
jest.mock('@/hooks/useChains', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('@/hooks/useAllAddressBooks', () => ({ useSafeNameResolver: () => () => '' }))

const mockDownloadCsv = jest.requireMock('../../utils/addressBookCsv').downloadCsv as jest.Mock
const mockUseChains = jest.requireMock('@/hooks/useChains').default as jest.Mock

const spaceId = faker.string.uuid()

const respondWithSpace = (name: string) =>
  server.use(
    http.get(`${GATEWAY_URL}/v1/spaces/${spaceId}`, () =>
      HttpResponse.json(spaceBuilder().with({ uuid: spaceId, name }).build()),
    ),
  )

const respondWithReport = (status: number, report = spaceReportBuilder().build()) =>
  server.use(
    http.get(`${GATEWAY_URL}/v1/spaces/${spaceId}/reports/now`, () =>
      status === 200 ? HttpResponse.json(report) : new HttpResponse(null, { status }),
    ),
  )

const renderExport = () => renderHook(() => useExportWorkspaceReport(spaceId))

describe('useExportWorkspaceReport', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseChains.mockReturnValue({ configs: [chainBuilder().with({ chainId: '1', chainName: 'Ethereum' }).build()] })
  })

  it('downloads the report as a CSV named after the Workspace and the report date', async () => {
    const safe = spaceReportSafeBuilder().with({ chainId: '1', name: 'Treasury main' }).build()
    respondWithSpace('Acme Treasury')
    respondWithReport(
      200,
      spaceReportBuilder()
        .with({ generatedAt: '2026-12-01T09:30:00.000Z', safes: [safe] })
        .build(),
    )
    const { result } = renderExport()

    await act(() => result.current.exportReport())

    expect(mockDownloadCsv).toHaveBeenCalledWith('safe-balances_acme-treasury_2026-12-01.csv', expect.any(String))
    const csv = mockDownloadCsv.mock.calls[0][1] as string
    expect(csv).toContain(`"Treasury main","${safe.address}","Ethereum","1"`)
    expect(result.current.error).toBeUndefined()
  })

  it('downloads nothing and keeps the error when the report request fails', async () => {
    respondWithSpace('Acme Treasury')
    respondWithReport(500)
    const { result } = renderExport()

    await act(() => result.current.exportReport())

    expect(mockDownloadCsv).not.toHaveBeenCalled()
    expect(result.current.error).toBeDefined()
    expect(result.current.isExporting).toBe(false)
  })

  it('clears the error when the next export succeeds', async () => {
    respondWithSpace('Acme Treasury')
    respondWithReport(500)
    const { result } = renderExport()
    await act(() => result.current.exportReport())
    respondWithReport(200)

    await act(() => result.current.exportReport())

    expect(result.current.error).toBeUndefined()
    expect(mockDownloadCsv).toHaveBeenCalledTimes(1)
  })
})
