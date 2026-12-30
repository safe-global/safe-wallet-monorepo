import { http, HttpResponse } from 'msw'
import { server } from '@/tests/server'
import { GATEWAY_URL } from '@/config/gateway'
import { createMockSafeTransaction } from '@/tests/transactions'
import { generatePreValidatedSignature } from '@safe-global/protocol-kit'
import proposeTx from '../proposeTransaction'
import { declaredAttributionBuilder } from '@/tests/builders/declaredAttribution'
import { getStoreInstance, makeStore, setStoreInstance } from '@/store'
import { selectNotifications } from '@/store/notificationsSlice'
import type { TransactionDetails } from '@safe-global/store/gateway/AUTO_GENERATED/transactions'
import { faker } from '@faker-js/faker'
import { transactionDetailsBuilder } from '@/tests/builders/transactionDetails'
import { workspaceNoteBuilder } from '@/tests/builders/workspaceNote'

describe('proposeTx', () => {
  const CHAIN_ID = '1'
  const SAFE_ADDRESS = '0x0000000000000000000000000000000000000123'
  const SENDER_ADDRESS = '0x1234567890123456789012345678901234567890'
  const SAFE_TX_HASH = '0x1234567890'

  beforeAll(() => {
    const testStore = makeStore({})
    setStoreInstance(testStore)
  })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should propose an unsigned transaction', async () => {
    const mockResponse: TransactionDetails = {
      txId: '123',
      safeAddress: SAFE_ADDRESS,
      txInfo: {
        type: 'Custom',
        humanDescription: undefined,
        to: {
          value: '0x123',
          name: undefined,
          logoUri: undefined,
        },
        dataSize: '100',
        value: undefined,
        isCancellation: false,
        methodName: undefined,
      },
      txHash: undefined,
      txStatus: 'AWAITING_CONFIRMATIONS',
      detailedExecutionInfo: undefined,
      safeAppInfo: undefined,
      note: undefined,
    }

    server.use(
      http.post(`${GATEWAY_URL}/v1/chains/${CHAIN_ID}/transactions/${SAFE_ADDRESS}/propose`, () => {
        return HttpResponse.json(mockResponse)
      }),
    )

    const tx = createMockSafeTransaction({
      to: '0x123',
      value: '1',
      data: '0x0',
    })

    const proposedTx = await proposeTx(CHAIN_ID, SAFE_ADDRESS, SENDER_ADDRESS, tx, SAFE_TX_HASH, {
      declared: undefined,
    })

    expect(proposedTx).toEqual(mockResponse)
    expect(proposedTx.txId).toBe('123')
  })

  it('should propose a signed transaction', async () => {
    const mockResponse: TransactionDetails = {
      txId: '456',
      safeAddress: SAFE_ADDRESS,
      txInfo: {
        type: 'Custom',
        humanDescription: undefined,
        to: {
          value: '0x456',
          name: undefined,
          logoUri: undefined,
        },
        dataSize: '100',
        value: '100',
        isCancellation: false,
        methodName: undefined,
      },
      txHash: '0xabcdef',
      txStatus: 'AWAITING_CONFIRMATIONS',
      detailedExecutionInfo: {
        type: 'MULTISIG',
        nonce: 1,
        confirmationsRequired: 2,
        confirmations: [],
        submittedAt: Date.now(),
        safeTxGas: '0',
        baseGas: '0',
        gasPrice: '0',
        gasToken: '0x0000000000000000000000000000000000000000',
        fee: '0',
        payment: '0',
        refundReceiver: { value: '0x0000000000000000000000000000000000000000' },
        safeTxHash: '0x0',
        signers: [],
        rejectors: [],
        trusted: false,
      },
      safeAppInfo: undefined,
      note: undefined,
    }

    server.use(
      http.post(`${GATEWAY_URL}/v1/chains/${CHAIN_ID}/transactions/${SAFE_ADDRESS}/propose`, () => {
        return HttpResponse.json(mockResponse)
      }),
    )

    const tx = createMockSafeTransaction({
      to: '0x456',
      value: '100',
      data: '0x0',
    })
    tx.addSignature(generatePreValidatedSignature(SENDER_ADDRESS))

    const proposedTx = await proposeTx(CHAIN_ID, SAFE_ADDRESS, SENDER_ADDRESS, tx, SAFE_TX_HASH, {
      declared: undefined,
    })

    expect(proposedTx).toEqual(mockResponse)
    expect(proposedTx.txId).toBe('456')
    expect(proposedTx.txStatus).toBe('AWAITING_CONFIRMATIONS')
  })

  it('should propose a transaction with origin', async () => {
    const mockResponse: TransactionDetails = {
      txId: '789',
      safeAddress: SAFE_ADDRESS,
      txInfo: {
        type: 'Custom',
        humanDescription: undefined,
        to: {
          value: '0x789',
          name: undefined,
          logoUri: undefined,
        },
        dataSize: '100',
        value: undefined,
        isCancellation: false,
        methodName: undefined,
      },
      txHash: undefined,
      txStatus: 'AWAITING_CONFIRMATIONS',
      detailedExecutionInfo: undefined,
      safeAppInfo: {
        id: 1,
        name: 'Test App',
        url: 'https://test.app',
      },
      note: undefined,
    }

    server.use(
      http.post(`${GATEWAY_URL}/v1/chains/${CHAIN_ID}/transactions/${SAFE_ADDRESS}/propose`, async ({ request }) => {
        const body = (await request.json()) as any
        expect(body.origin).toBe('https://test.app')
        return HttpResponse.json(mockResponse)
      }),
    )

    const tx = createMockSafeTransaction({
      to: '0x789',
      value: '0',
      data: '0x0',
    })

    const proposedTx = await proposeTx(CHAIN_ID, SAFE_ADDRESS, SENDER_ADDRESS, tx, SAFE_TX_HASH, {
      origin: 'https://test.app',
      declared: undefined,
    })

    expect(proposedTx).toEqual(mockResponse)
  })

  it('should handle API errors gracefully', async () => {
    server.use(
      http.post(`${GATEWAY_URL}/v1/chains/${CHAIN_ID}/transactions/${SAFE_ADDRESS}/propose`, () => {
        return HttpResponse.json({ message: 'Invalid transaction' }, { status: 400 })
      }),
    )

    const tx = createMockSafeTransaction({
      to: '0x123',
      value: '1',
      data: '0x0',
    })

    await expect(
      proposeTx(CHAIN_ID, SAFE_ADDRESS, SENDER_ADDRESS, tx, SAFE_TX_HASH, { declared: undefined }),
    ).rejects.toThrow()
  })

  it('should throw an error with proper message when propose endpoint returns 422', async () => {
    const errorResponse = {
      code: 422,
      message: 'Just one signature is expected if using delegates',
    }

    server.use(
      http.post(`${GATEWAY_URL}/v1/chains/${CHAIN_ID}/transactions/${SAFE_ADDRESS}/propose`, () => {
        return HttpResponse.json(errorResponse, { status: 422 })
      }),
    )

    const tx = createMockSafeTransaction({
      to: '0x123',
      value: '1',
      data: '0x0',
    })

    await expect(
      proposeTx(CHAIN_ID, SAFE_ADDRESS, SENDER_ADDRESS, tx, SAFE_TX_HASH, { declared: undefined }),
    ).rejects.toThrow('Just one signature is expected if using delegates')
  })

  it('should preserve status code in error when propose endpoint returns 422', async () => {
    const errorResponse = {
      code: 422,
      message: 'Just one signature is expected if using delegates',
    }

    server.use(
      http.post(`${GATEWAY_URL}/v1/chains/${CHAIN_ID}/transactions/${SAFE_ADDRESS}/propose`, () => {
        return HttpResponse.json(errorResponse, { status: 422 })
      }),
    )

    const tx = createMockSafeTransaction({
      to: '0x123',
      value: '1',
      data: '0x0',
    })

    try {
      await proposeTx(CHAIN_ID, SAFE_ADDRESS, SENDER_ADDRESS, tx, SAFE_TX_HASH, { declared: undefined })
      assert.fail('Expected proposeTx to throw an error')
    } catch (error) {
      expect(error).toBeInstanceOf(Error)
      expect((error as any).status).toBe(422)
      expect((error as Error).message).toBe('Just one signature is expected if using delegates')
      // Verify it's not displaying "[object Object]"
      expect((error as Error).message).not.toContain('[object Object]')
    }
  })

  it('should include correct transaction data in the request', async () => {
    let capturedRequest: any

    server.use(
      http.post(`${GATEWAY_URL}/v1/chains/${CHAIN_ID}/transactions/${SAFE_ADDRESS}/propose`, async ({ request }) => {
        capturedRequest = await request.json()
        return HttpResponse.json({
          txId: '123',
          safeAddress: SAFE_ADDRESS,
          txInfo: {
            type: 'Custom',
            to: { value: '0x123' },
            dataSize: '100',
            isCancellation: false,
          },
          txStatus: 'AWAITING_CONFIRMATIONS',
        })
      }),
    )

    const tx = createMockSafeTransaction({
      to: '0x999',
      value: '500',
      data: '0xabcd',
    })

    await proposeTx(CHAIN_ID, SAFE_ADDRESS, SENDER_ADDRESS, tx, SAFE_TX_HASH, { declared: undefined })

    expect(capturedRequest).toMatchObject({
      to: '0x999',
      value: '500',
      data: '0xabcd',
      operation: 0,
      safeTxHash: SAFE_TX_HASH,
      sender: SENDER_ADDRESS,
    })

    // Verify all required fields are present
    expect(capturedRequest.nonce).toBeDefined()
    expect(capturedRequest.safeTxGas).toBeDefined()
    expect(capturedRequest.baseGas).toBeDefined()
    expect(capturedRequest.gasPrice).toBeDefined()
  })

  it('should include the nested transaction in the request when given', async () => {
    let capturedRequest: any

    server.use(
      http.post(`${GATEWAY_URL}/v1/chains/${CHAIN_ID}/transactions/${SAFE_ADDRESS}/propose`, async ({ request }) => {
        capturedRequest = await request.json()
        return HttpResponse.json({
          txId: '123',
          safeAddress: SAFE_ADDRESS,
          txInfo: {
            type: 'Custom',
            to: { value: '0x123' },
            dataSize: '100',
            isCancellation: false,
          },
          txStatus: 'AWAITING_CONFIRMATIONS',
        })
      }),
    )

    const tx = createMockSafeTransaction({
      to: '0x999',
      value: '0',
      data: '0xd4d9bdcd',
    })

    const nestedChildTx = {
      chainId: CHAIN_ID,
      safe: '0x0000000000000000000000000000000000000def',
      nonce: 7,
      to: '0x0000000000000000000000000000000000000456',
      value: '1000000000000000000',
      data: '0xabcdef',
      operation: 0,
      safeTxGas: '0',
      baseGas: '0',
      gasPrice: '0',
      gasToken: '0x0000000000000000000000000000000000000000',
      refundReceiver: '0x0000000000000000000000000000000000000000',
    }

    await proposeTx(CHAIN_ID, SAFE_ADDRESS, SENDER_ADDRESS, tx, SAFE_TX_HASH, {
      nestedTransaction: nestedChildTx,
      declared: undefined,
    })

    expect(capturedRequest.nestedTransaction).toEqual({
      to: '0x0000000000000000000000000000000000000456',
      value: '1000000000000000000',
      data: '0xabcdef',
      operation: 0,
      safeTxGas: '0',
      baseGas: '0',
      gasPrice: '0',
      gasToken: '0x0000000000000000000000000000000000000000',
      refundReceiver: '0x0000000000000000000000000000000000000000',
      nonce: '7',
    })
  })

  it('should omit the nested transaction field when none is given', async () => {
    let capturedRequest: any

    server.use(
      http.post(`${GATEWAY_URL}/v1/chains/${CHAIN_ID}/transactions/${SAFE_ADDRESS}/propose`, async ({ request }) => {
        capturedRequest = await request.json()
        return HttpResponse.json({
          txId: '123',
          safeAddress: SAFE_ADDRESS,
          txInfo: {
            type: 'Custom',
            to: { value: '0x123' },
            dataSize: '100',
            isCancellation: false,
          },
          txStatus: 'AWAITING_CONFIRMATIONS',
        })
      }),
    )

    const tx = createMockSafeTransaction({
      to: '0x999',
      value: '0',
      data: '0xd4d9bdcd',
    })

    await proposeTx(CHAIN_ID, SAFE_ADDRESS, SENDER_ADDRESS, tx, SAFE_TX_HASH, { declared: undefined })

    expect(capturedRequest).not.toHaveProperty('nestedTransaction')
  })

  it('should send the declared attribution on the parent proposal only', async () => {
    let capturedRequest: Record<string, unknown> | undefined
    server.use(
      http.post(`${GATEWAY_URL}/v1/chains/${CHAIN_ID}/transactions/${SAFE_ADDRESS}/propose`, async ({ request }) => {
        capturedRequest = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ txId: '123', safeAddress: SAFE_ADDRESS, txStatus: 'AWAITING_CONFIRMATIONS' })
      }),
    )
    const tx = createMockSafeTransaction({ to: '0x999', value: '0', data: '0xd4d9bdcd' })
    const nestedChildTx = {
      chainId: CHAIN_ID,
      safe: '0x0000000000000000000000000000000000000def',
      nonce: 7,
      to: '0x0000000000000000000000000000000000000456',
      value: '0',
      data: '0x',
      operation: 0,
      safeTxGas: '0',
      baseGas: '0',
      gasPrice: '0',
      gasToken: '0x0000000000000000000000000000000000000000',
      refundReceiver: '0x0000000000000000000000000000000000000000',
    }
    const declared = declaredAttributionBuilder().build()

    await proposeTx(CHAIN_ID, SAFE_ADDRESS, SENDER_ADDRESS, tx, SAFE_TX_HASH, {
      nestedTransaction: nestedChildTx,
      declared,
    })

    expect(capturedRequest?.declared).toEqual(declared)
    expect(capturedRequest?.nestedTransaction).not.toHaveProperty('declared')
  })

  it('should omit the declared field when nothing is declared', async () => {
    let capturedRequest: Record<string, unknown> | undefined
    server.use(
      http.post(`${GATEWAY_URL}/v1/chains/${CHAIN_ID}/transactions/${SAFE_ADDRESS}/propose`, async ({ request }) => {
        capturedRequest = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ txId: '123', safeAddress: SAFE_ADDRESS, txStatus: 'AWAITING_CONFIRMATIONS' })
      }),
    )
    const tx = createMockSafeTransaction({ to: '0x999', value: '0', data: '0x' })

    await proposeTx(CHAIN_ID, SAFE_ADDRESS, SENDER_ADDRESS, tx, SAFE_TX_HASH, { declared: undefined })

    expect(capturedRequest).not.toHaveProperty('declared')
  })

  describe('with a Workspace note', () => {
    const SPACE_ID = faker.string.uuid()
    const spaceProposeUrl = `${GATEWAY_URL}/v1/spaces/${SPACE_ID}/transactions/${CHAIN_ID}/${SAFE_ADDRESS}/propose`
    const plainProposeUrl = `${GATEWAY_URL}/v1/chains/${CHAIN_ID}/transactions/${SAFE_ADDRESS}/propose`
    const noteNotSaved = () =>
      selectNotifications(getStoreInstance().getState()).filter((n) => n.groupKey === 'workspace-note-not-saved')

    let plainProposals: number

    beforeEach(() => {
      setStoreInstance(makeStore({}))
      plainProposals = 0
      server.use(
        http.post(plainProposeUrl, () => {
          plainProposals += 1
          return HttpResponse.json(transactionDetailsBuilder().build())
        }),
      )
    })

    const propose = (text: string) =>
      proposeTx(
        CHAIN_ID,
        SAFE_ADDRESS,
        SENDER_ADDRESS,
        createMockSafeTransaction({ to: '0x999', value: '0', data: '0x' }),
        SAFE_TX_HASH,
        {
          declared: undefined,
          workspaceNote: { spaceId: SPACE_ID, text },
        },
      )

    it('proposes through the Workspace with the note, and not through the plain route', async () => {
      const text = faker.lorem.sentence()
      const proposed = {
        ...transactionDetailsBuilder().build(),
        workspaceNote: workspaceNoteBuilder().with({ text }).build(),
      }
      let capturedRequest: Record<string, unknown> | undefined
      server.use(
        http.post(spaceProposeUrl, async ({ request }) => {
          capturedRequest = (await request.json()) as Record<string, unknown>
          return HttpResponse.json(proposed)
        }),
      )

      const result = await propose(text)

      expect(capturedRequest).toMatchObject({ workspaceNote: text, safeTxHash: SAFE_TX_HASH, sender: SENDER_ADDRESS })
      expect(result).toEqual(proposed)
      expect(plainProposals).toBe(0)
      expect(noteNotSaved()).toHaveLength(0)
    })

    it('warns when the transaction was proposed but CGW could not save its note', async () => {
      const proposed = { ...transactionDetailsBuilder().build(), workspaceNote: null }
      server.use(http.post(spaceProposeUrl, () => HttpResponse.json(proposed)))

      const result = await propose(faker.lorem.sentence())

      expect(result).toEqual(proposed)
      expect(plainProposals).toBe(0)
      expect(noteNotSaved()).toHaveLength(1)
    })

    it.each([401, 402, 403, 404, 409, 429])(
      'proposes without the note, and warns, when the Workspace refuses it with %i',
      async (status) => {
        server.use(http.post(spaceProposeUrl, () => HttpResponse.json({ message: faker.lorem.words() }, { status })))

        await propose(faker.lorem.sentence())

        expect(plainProposals).toBe(1)
        expect(noteNotSaved()).toHaveLength(1)
      },
    )

    it('throws, without proposing again or warning, when the Workspace route rejects the proposal with 422', async () => {
      const message = faker.lorem.words()
      server.use(http.post(spaceProposeUrl, () => HttpResponse.json({ message }, { status: 422 })))

      await expect(propose(faker.lorem.sentence())).rejects.toThrow(message)

      expect(plainProposals).toBe(0)
      expect(noteNotSaved()).toHaveLength(0)
    })

    it('throws, without warning, when the note is refused and the plain proposal then fails', async () => {
      const message = faker.lorem.words()
      server.use(
        http.post(spaceProposeUrl, () => HttpResponse.json({ message: faker.lorem.words() }, { status: 403 })),
        http.post(plainProposeUrl, () => HttpResponse.json({ message }, { status: 422 })),
      )

      await expect(propose(faker.lorem.sentence())).rejects.toThrow(message)

      expect(noteNotSaved()).toHaveLength(0)
    })

    it('throws, without proposing again, when the Workspace route fails with a server error', async () => {
      const message = faker.lorem.words()
      server.use(http.post(spaceProposeUrl, () => HttpResponse.json({ message }, { status: 503 })))

      await expect(propose(faker.lorem.sentence())).rejects.toThrow(message)

      expect(plainProposals).toBe(0)
      expect(noteNotSaved()).toHaveLength(0)
    })
  })
})
