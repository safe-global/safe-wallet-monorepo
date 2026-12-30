import type { Mock } from 'vitest'
import { render, screen, waitFor } from '@/tests/test-utils'
import { userEvent } from '@testing-library/user-event'
import TxNonce from '../index'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { TxFlowContext, initialContext as initialTxFlowContext } from '@/components/tx-flow/TxFlowProvider'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'

vi.mock('@/hooks/useSafeInfo')
vi.mock('@/hooks/usePreviousNonces')
vi.mock('@/hooks/useTxQueue')
vi.mock('@/hooks/useAddressBook', () => ({
  default: () => ({}),
}))

// Regression: both reset paths must propagate to SafeTxContext, not only the rendered text.

const mockUseSafeInfo = (await import('@/hooks/useSafeInfo')).default as Mock
const mockUsePreviousNonces = (await import('@/hooks/usePreviousNonces')).default as Mock
const mockUseQueuedTxByNonce = (await import('@/hooks/useTxQueue')).useQueuedTxByNonce as Mock

const SAFE_NONCE = 5

const defaultSafeTxContext: SafeTxContextParams = {
  safeTx: undefined,
  setSafeTx: vi.fn(),
  safeMessage: undefined,
  setSafeMessage: vi.fn(),
  safeMessageHash: undefined,
  setSafeMessageHash: vi.fn(),
  safeTxError: undefined,
  setSafeTxError: vi.fn(),
  nonce: SAFE_NONCE,
  setNonce: vi.fn(),
  nonceNeeded: true,
  setNonceNeeded: vi.fn(),
  safeTxGas: undefined,
  setSafeTxGas: vi.fn(),
  recommendedNonce: SAFE_NONCE,
  txOrigin: undefined,
  setTxOrigin: vi.fn(),
  isReadOnly: false,
  feeGasToken: undefined,
  setFeeGasToken: vi.fn(),
}

const renderTxNonce = (contextOverrides: Partial<SafeTxContextParams> = {}) => {
  const contextValue = { ...defaultSafeTxContext, ...contextOverrides }
  render(
    <TxFlowContext.Provider value={initialTxFlowContext}>
      <SafeTxContext.Provider value={contextValue}>
        <TxNonce />
      </SafeTxContext.Provider>
    </TxFlowContext.Provider>,
  )
  return contextValue
}

const getNonceInput = () => screen.getByRole('combobox') as HTMLInputElement

describe('TxNonce context sync', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const safe = extendedSafeInfoBuilder().with({ nonce: SAFE_NONCE }).build()
    mockUseSafeInfo.mockReturnValue({
      safe,
      safeAddress: safe.address.value,
      safeLoaded: true,
      safeLoading: false,
    })
    mockUsePreviousNonces.mockReturnValue([])
    mockUseQueuedTxByNonce.mockReturnValue([])
  })

  it('propagates the recommended nonce to SafeTxContext when the reset button is clicked', async () => {
    const user = userEvent.setup()
    const contextValue = renderTxNonce({ nonce: 10, recommendedNonce: 5 })

    const resetButton = screen.getByRole('button', { name: /reset to recommended nonce/i })
    await user.click(resetButton)

    await waitFor(() => {
      expect(contextValue.setNonce).toHaveBeenCalledWith(5)
    })

    expect(getNonceInput()).toHaveValue('5')
  })

  it('propagates the recommended nonce to SafeTxContext when an invalid value is recovered onBlur', async () => {
    const user = userEvent.setup()
    const contextValue = renderTxNonce({ nonce: 10, recommendedNonce: 12 })

    const input = getNonceInput()
    await user.clear(input)
    await user.type(input, '1')
    await waitFor(() => expect(input).toHaveAttribute('aria-label', "Nonce can't be lower than 5"))

    await user.click(document.body)

    await waitFor(() => {
      expect(contextValue.setNonce).toHaveBeenCalledWith(12)
    })

    expect(getNonceInput()).toHaveValue('12')
  })
})
