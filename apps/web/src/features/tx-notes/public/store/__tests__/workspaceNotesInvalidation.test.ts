import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { cgwApi as spacesApi } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { cgwApi as workspaceNotesApi } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { GATEWAY_URL } from '@/config/gateway'
import { makeStore } from '@/store'
import { server } from '@/tests/server'
import { waitFor } from '@/tests/test-utils'
import { workspaceNoteBuilder } from '@/tests/builders/workspaceNote'

describe('Workspace note cache invalidation', () => {
  const spaceId = faker.string.uuid()
  const note = workspaceNoteBuilder().build()
  const { chainId, safeTxHash } = note

  let requests: { queue: number; notes: number }

  beforeEach(() => {
    requests = { queue: 0, notes: 0 }
    server.use(
      http.get(`${GATEWAY_URL}/v1/spaces/${spaceId}/transactions/queued`, () => {
        requests.queue += 1
        return HttpResponse.json({ results: {}, counts: {}, count: 0 })
      }),
      http.get(`${GATEWAY_URL}/v1/spaces/${spaceId}/transactions/notes`, () => {
        requests.notes += 1
        return HttpResponse.json({ notes: [note] })
      }),
      http.delete(`${GATEWAY_URL}/v1/spaces/${spaceId}/transactions/notes/${chainId}/${safeTxHash}`, () => {
        return new HttpResponse(null, { status: 204 })
      }),
    )
  })

  it('refetches the note and the Workspace queue once the note is deleted', async () => {
    const store = makeStore({})
    const queue = store.dispatch(spacesApi.endpoints.spaceTransactionsGetTransactionQueueV1.initiate({ spaceId }))
    const notes = store.dispatch(
      workspaceNotesApi.endpoints.spaceTransactionsGetNotesV1.initiate({ spaceId, chainId, safeTxHashes: safeTxHash }),
    )
    await Promise.all([queue, notes])
    expect(requests).toEqual({ queue: 1, notes: 1 })

    await store.dispatch(
      workspaceNotesApi.endpoints.spaceTransactionsDeleteNoteV1.initiate({ spaceId, chainId, safeTxHash }),
    )

    await waitFor(() => {
      expect(requests).toEqual({ queue: 2, notes: 2 })
    })
  })
})
