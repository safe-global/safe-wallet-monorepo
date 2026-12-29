import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { configureStore } from '@reduxjs/toolkit'
import { faker } from '@faker-js/faker'
import { cgwClient, setBaseUrl } from '../cgwClient'
import { cgwApi as transactionsApi } from '../AUTO_GENERATED/transactions'

const GATEWAY_URL = 'https://test-gateway.safe.global'

describe('path parameters of the generated endpoints', () => {
  const requestedPaths: string[] = []
  const server = setupServer(
    http.get(`${GATEWAY_URL}/*`, ({ request }) => {
      requestedPaths.push(new URL(request.url).pathname)
      return HttpResponse.json({})
    }),
  )

  const requestTransaction = (id: string) => {
    const store = configureStore({
      reducer: { [cgwClient.reducerPath]: cgwClient.reducer },
      middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(cgwClient.middleware),
    })
    return store.dispatch(transactionsApi.endpoints.transactionsGetTransactionByIdV1.initiate({ chainId: '1', id }))
  }

  beforeAll(() => {
    setBaseUrl(GATEWAY_URL)
    server.listen({ onUnhandledRequest: 'error' })
  })

  beforeEach(() => {
    requestedPaths.length = 0
  })

  afterAll(() => server.close())

  it.each(['first/second', 'first?second', 'first#second', 'first%2Fsecond'])('encodes the value %s', async (id) => {
    await requestTransaction(id)

    const [, , , , , segment, ...rest] = requestedPaths[0].split('/')
    expect(decodeURIComponent(segment)).toBe(id)
    expect(rest).toEqual([])
  })

  it('leaves a transaction id unchanged', async () => {
    const id = `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`

    await requestTransaction(id)

    expect(requestedPaths).toEqual([`/v1/chains/1/transactions/${id}`])
  })
})
