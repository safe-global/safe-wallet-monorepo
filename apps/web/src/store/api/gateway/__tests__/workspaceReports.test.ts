import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { act, renderHook, waitFor } from '@/tests/test-utils'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { useAppDispatch } from '@/store'
import {
  cgwApi,
  useSpaceSafesCreateV1Mutation,
  useSpaceSafesDeleteV1Mutation,
  useSpaceSettingsUpdateV1Mutation,
} from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { useReportsGetReportsV1Query } from '../workspaceReports'

const SPACE_ID = faker.string.uuid()

const reports = {
  now: {
    period: 'now',
    periodEnd: null,
    state: 'complete',
    fiatCode: 'USD',
    total: '1',
    safeCount: 1,
    capturedAt: '2026-12-01T00:00:00Z',
    closedAt: null,
    previousPeriod: null,
    change: null,
  },
  periods: [],
}

const serveReports = (): string[] => {
  const requests: string[] = []
  server.use(
    http.get(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/reports`, ({ request }) => {
      requests.push(request.url)
      return HttpResponse.json(reports)
    }),
    http.patch(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/settings`, () => HttpResponse.json({ currency: 'EUR' })),
    http.post(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/safes`, () => new HttpResponse(null, { status: 201 })),
    http.delete(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/safes`, () => new HttpResponse(null, { status: 204 })),
  )
  return requests
}

const renderReports = () =>
  renderHook(() => ({
    reports: useReportsGetReportsV1Query({ spaceId: SPACE_ID }),
    saveSettings: useSpaceSettingsUpdateV1Mutation()[0],
    addSafes: useSpaceSafesCreateV1Mutation()[0],
    removeSafes: useSpaceSafesDeleteV1Mutation()[0],
    dispatch: useAppDispatch(),
  }))

describe('workspaceReports', () => {
  it('refetches the reports when the Workspace currency is saved', async () => {
    const requests = serveReports()
    const { result } = renderReports()
    await waitFor(() => expect(result.current.reports.isSuccess).toBe(true))

    await act(async () => {
      await result.current.saveSettings({ spaceId: SPACE_ID, updateSpaceSettingsDto: { currency: 'EUR' } })
    })

    await waitFor(() => expect(requests).toHaveLength(2))
  })

  it.each(['addSafes', 'removeSafes'] as const)('refetches the reports on %s', async (mutation) => {
    const requests = serveReports()
    const { result } = renderReports()
    await waitFor(() => expect(result.current.reports.isSuccess).toBe(true))
    const safes = [{ chainId: '1', address: faker.finance.ethereumAddress() }]

    await act(async () => {
      if (mutation === 'addSafes') await result.current.addSafes({ spaceId: SPACE_ID, createSpaceSafesDto: { safes } })
      else await result.current.removeSafes({ spaceId: SPACE_ID, deleteSpaceSafesDto: { safes } })
    })

    await waitFor(() => expect(requests).toHaveLength(2))
  })

  it('does not refetch the reports for other Workspace changes', async () => {
    const requests = serveReports()
    const { result } = renderReports()
    await waitFor(() => expect(result.current.reports.isSuccess).toBe(true))

    await act(async () => {
      result.current.dispatch(cgwApi.util.invalidateTags(['spaces']))
    })

    // A matching tag has started the refetch once act settles, so no timer is needed to see that none started
    expect(result.current.reports.isFetching).toBe(false)
    expect(requests).toHaveLength(1)
  })
})
