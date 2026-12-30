import type { Mock, MockedFunction } from 'vitest'
import type { SafeTransaction } from '@safe-global/types-kit'

import { resolveFeeParams } from '../resolveFeeParams'
import { createTx } from '@/services/tx/tx-sender/create'
import { gatewayApi } from '@/store/api/gateway'
import { createSafeTx } from '@/tests/builders/safeTx'
import type { AppDispatch } from '@/store'
import { FEE_COLLECTORS } from '../../public/constants'

vi.mock('@/services/tx/tx-sender/create', async () => ({
  ...(await vi.importActual('@/services/tx/tx-sender/create')),
  createTx: vi.fn(),
}))

const mockTrackError = vi.fn()
vi.mock('@/services/exceptions', () => ({
  trackError: (...args: unknown[]) => mockTrackError(...args),
  Errors: { _821: '821: Untrusted gas-fee refundReceiver returned by CGW' },
}))

vi.mock('@/store/api/gateway', () => ({
  gatewayApi: {
    endpoints: {
      getPayFromSafeFeePreview: {
        initiate: vi.fn(),
      },
    },
  },
}))

const mockCreateTx = createTx as MockedFunction<typeof createTx>
const mockInitiate = gatewayApi.endpoints.getPayFromSafeFeePreview.initiate as unknown as Mock

const buildDispatch = (thunkResult: unknown): AppDispatch => {
  return vi.fn(() => thunkResult) as unknown as AppDispatch
}

const buildThunk = (unwrapResult: Promise<unknown>) => ({
  unwrap: vi.fn(() => unwrapResult),
})

describe('resolveFeeParams', () => {
  const safeTx: SafeTransaction = createSafeTx()

  const previewResponse = {
    txData: {
      chainId: 1,
      safeAddress: '0xsafe',
      safeTxGas: '150000',
      baseGas: '48564',
      gasPrice: '195000000000000',
      gasToken: '0xa0b86991000000000000000000000000000000aa',
      refundReceiver: FEE_COLLECTORS[0],
      numberSignatures: 3,
    },
    relayCost: { fiatCode: 'USD', fiatValue: '38.22' },
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('dispatches the preview with forceRefetch and merges txData fields into a new SafeTransaction', async () => {
    const mergedTx = createSafeTx('0xmerged')
    mockCreateTx.mockResolvedValue(mergedTx)
    const thunkArg = { kind: 'thunk' }
    mockInitiate.mockReturnValue(thunkArg)

    const dispatch = buildDispatch(buildThunk(Promise.resolve(previewResponse)))

    const result = await resolveFeeParams({
      chainId: '1',
      safeAddress: '0xsafe',
      safeTx,
      gasToken: '0xa0b86991000000000000000000000000000000aa',
      numberSignatures: 3,
      dispatch,
    })

    expect(mockInitiate).toHaveBeenCalledWith(
      {
        chainId: '1',
        safeAddress: '0xsafe',
        tx: {
          to: safeTx.data.to,
          value: safeTx.data.value,
          data: safeTx.data.data,
          operation: safeTx.data.operation,
          gasToken: '0xa0b86991000000000000000000000000000000aa',
          numberSignatures: 3,
          nonce: safeTx.data.nonce,
          fiatCode: 'USD',
        },
      },
      { forceRefetch: true },
    )
    expect(dispatch).toHaveBeenCalledWith(thunkArg)

    expect(mockCreateTx).toHaveBeenCalledWith(
      expect.objectContaining({
        safeTxGas: '150000',
        baseGas: '48564',
        gasPrice: '195000000000000',
        gasToken: '0xa0b86991000000000000000000000000000000aa',
        refundReceiver: FEE_COLLECTORS[0],
      }),
      safeTx.data.nonce,
      undefined,
    )
    expect(result).toBe(mergedTx)
  })

  it("builds the merged tx with the scope's Safe in a Space-level flow", async () => {
    mockCreateTx.mockResolvedValue(createSafeTx('0xmerged'))
    mockInitiate.mockReturnValue({ kind: 'thunk' })
    const scope = { chainId: '1', safeAddress: '0xsafe', sdk: undefined, web3ReadOnly: undefined }

    await resolveFeeParams({
      chainId: '1',
      safeAddress: '0xsafe',
      safeTx,
      gasToken: '0xa0b86991000000000000000000000000000000aa',
      numberSignatures: 3,
      dispatch: buildDispatch(buildThunk(Promise.resolve(previewResponse))),
      scope,
    })

    expect(mockCreateTx).toHaveBeenCalledWith(expect.anything(), safeTx.data.nonce, scope)
  })

  it('passes the user currency through as fiatCode (falling back to USD when unsupported)', async () => {
    mockCreateTx.mockResolvedValue(createSafeTx('0xmerged'))
    mockInitiate.mockReturnValue({ kind: 'thunk' })

    // Supported fiat is forwarded as-is...
    await resolveFeeParams({
      chainId: '1',
      safeAddress: '0xsafe',
      safeTx,
      gasToken: '0xa0b86991000000000000000000000000000000aa',
      numberSignatures: 3,
      currency: 'eur',
      dispatch: buildDispatch(buildThunk(Promise.resolve(previewResponse))),
    })
    expect(mockInitiate).toHaveBeenLastCalledWith(
      expect.objectContaining({ tx: expect.objectContaining({ fiatCode: 'EUR' }) }),
      { forceRefetch: true },
    )

    // ...an unsupported display currency falls back to USD.
    await resolveFeeParams({
      chainId: '1',
      safeAddress: '0xsafe',
      safeTx,
      gasToken: '0xa0b86991000000000000000000000000000000aa',
      numberSignatures: 3,
      currency: 'COP',
      dispatch: buildDispatch(buildThunk(Promise.resolve(previewResponse))),
    })
    expect(mockInitiate).toHaveBeenLastCalledWith(
      expect.objectContaining({ tx: expect.objectContaining({ fiatCode: 'USD' }) }),
      { forceRefetch: true },
    )
  })

  it('throws when CGW returns an unknown refundReceiver (defense-in-depth)', async () => {
    const tampered = {
      ...previewResponse,
      txData: { ...previewResponse.txData, refundReceiver: '0xattacker0000000000000000000000000000aaaa' },
    }
    mockInitiate.mockReturnValue({ kind: 'thunk' })
    const dispatch = buildDispatch(buildThunk(Promise.resolve(tampered)))

    await expect(
      resolveFeeParams({
        chainId: '1',
        safeAddress: '0xsafe',
        safeTx,
        gasToken: '0xa0b86991000000000000000000000000000000aa',
        numberSignatures: 3,
        dispatch,
      }),
    ).rejects.toThrow(/untrusted refundReceiver/)

    expect(mockCreateTx).not.toHaveBeenCalled()
    expect(mockTrackError).toHaveBeenCalledWith(
      expect.stringContaining('821'),
      expect.stringContaining('Untrusted Pay from Safe refundReceiver'),
    )
  })

  it('throws when CGW quotes the fee in another gas token than the one picked', async () => {
    mockInitiate.mockReturnValue({})
    const otherToken = '0xdac17f958d2ee523a2206206994597c13d831ec7'
    const dispatch = buildDispatch(
      buildThunk(Promise.resolve({ ...previewResponse, txData: { ...previewResponse.txData, gasToken: otherToken } })),
    )

    const resolve = resolveFeeParams({
      chainId: '1',
      safeAddress: '0xsafe',
      safeTx,
      gasToken: previewResponse.txData.gasToken,
      numberSignatures: 3,
      dispatch,
    })

    await expect(resolve).rejects.toThrow('not in the gas token picked')
    expect(mockCreateTx).not.toHaveBeenCalled()
  })

  it('propagates errors from the preview dispatch', async () => {
    mockInitiate.mockReturnValue({ kind: 'thunk' })
    const dispatch = buildDispatch(buildThunk(Promise.reject(new Error('CGW 403'))))

    await expect(
      resolveFeeParams({
        chainId: '1',
        safeAddress: '0xsafe',
        safeTx,
        gasToken: '0xa0b86991000000000000000000000000000000aa',
        numberSignatures: 3,
        dispatch,
      }),
    ).rejects.toThrow('CGW 403')

    expect(mockCreateTx).not.toHaveBeenCalled()
  })
})
