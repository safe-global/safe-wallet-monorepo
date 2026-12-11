import { act, advanceClock, render, waitFor } from '@/tests/test-utils'
import { UpdateSafeReview } from './UpdateSafeReview'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { createUpdateSafeTxs } from '@/services/tx/safeUpdateParams'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { safeSDKCreating } from '@/tests/mocks/safeSDK'
import { safeTxBuilder } from '@/tests/builders/safeTx'

jest.mock('@/services/tx/safeUpdateParams')
jest.mock('@/hooks/useSafeInfo')
jest.mock('@/hooks/useChains')
jest.mock('@/components/tx/ReviewTransactionV2', () => ({
  __esModule: true,
  default: () => null,
}))

const mockCreateUpdateSafeTxs = jest.mocked(createUpdateSafeTxs)
const mockUseSafeInfo = jest.requireMock('@/hooks/useSafeInfo').default as jest.Mock
const mockUseCurrentChain = jest.requireMock('@/hooks/useChains').useCurrentChain as jest.Mock

const MIGRATION_TX = { to: '0x6439e7ABD8Bb915A5263094784C5CF561c4172AC', data: '0xed007fc6', value: '0' }

describe('UpdateSafeReview', () => {
  const setSafeTx = jest.fn()
  const setSafeTxError = jest.fn()

  const renderWithContext = () =>
    render(
      <SafeTxContext.Provider value={{ setSafeTx, setSafeTxError } as never}>
        <UpdateSafeReview onSubmit={jest.fn()} />
      </SafeTxContext.Provider>,
    )

  beforeEach(() => {
    jest.clearAllMocks()
    mockUseSafeInfo.mockReturnValue({ safe: { version: '1.4.1', chainId: '1' }, safeLoaded: true })
    mockUseCurrentChain.mockReturnValue({ chainId: '1', recommendedMasterCopyVersion: '1.5.0' })
  })

  afterEach(() => act(() => setSafeSDK(undefined)))

  it('sets the Safe transaction when tx creation succeeds', async () => {
    const safeTx = safeTxBuilder().build()
    mockCreateUpdateSafeTxs.mockResolvedValue([MIGRATION_TX])
    act(() => setSafeSDK(safeSDKCreating(safeTx)))

    renderWithContext()

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(safeTx))
    expect(setSafeTxError).not.toHaveBeenCalled()
  })

  it('surfaces tx-creation failures via setSafeTxError instead of spinning forever', async () => {
    mockCreateUpdateSafeTxs.mockRejectedValue(new Error('no changeMasterCopy on this version'))
    act(() => setSafeSDK(safeSDKCreating(safeTxBuilder().build())))

    renderWithContext()

    await waitFor(() => expect(setSafeTxError).toHaveBeenCalled())
    expect(setSafeTxError.mock.calls[0][0]).toBeInstanceOf(Error)
    expect(setSafeTx).not.toHaveBeenCalled()
  })

  it('builds the update transaction once the Safe SDK is ready when the review opens before it', async () => {
    const safeTx = safeTxBuilder().build()
    mockCreateUpdateSafeTxs.mockResolvedValue([MIGRATION_TX])

    renderWithContext()
    await advanceClock(1000)
    act(() => setSafeSDK(safeSDKCreating(safeTx)))

    await waitFor(() => expect(setSafeTx).toHaveBeenCalledWith(safeTx))
    expect(setSafeTxError).not.toHaveBeenCalled()
  })
})
