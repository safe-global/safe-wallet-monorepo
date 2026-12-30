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

/**
 * Guards the nonce field against Base UI's single-selection close handler, which resets the input
 * to the selected value on dismiss. With selection left uncontrolled (`inputValue` but no
 * `value`/`onValueChange`) that reset discarded whatever the user had typed.
 */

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

const renderTxNonce = (contextOverrides: Partial<SafeTxContextParams> = {}) =>
  render(
    <TxFlowContext.Provider value={initialTxFlowContext}>
      <SafeTxContext.Provider value={{ ...defaultSafeTxContext, ...contextOverrides }}>
        <TxNonce />
      </SafeTxContext.Provider>
    </TxFlowContext.Provider>,
  )

const getNonceInput = () => screen.getByRole('combobox') as HTMLInputElement

describe('TxNonce typed value', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const safe = extendedSafeInfoBuilder().with({ nonce: SAFE_NONCE }).build()
    mockUseSafeInfo.mockReturnValue({
      safe,
      safeAddress: safe.address.value,
      safeLoaded: true,
      safeLoading: false,
    })
    mockUsePreviousNonces.mockReturnValue([4, 3])
    mockUseQueuedTxByNonce.mockReturnValue([])
  })

  it('keeps a typed nonce when the dropdown is dismissed with Escape', async () => {
    const user = userEvent.setup()
    renderTxNonce()

    const input = getNonceInput()
    await user.click(input)
    await waitFor(() => expect(screen.getByRole('listbox')).toBeInTheDocument())

    await user.clear(input)
    await user.type(input, '12')
    expect(input).toHaveValue('12')

    await user.keyboard('{Escape}')
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'))

    expect(input).toHaveValue('12')
  })

  it('keeps a typed nonce when the dropdown is dismissed by clicking outside', async () => {
    const user = userEvent.setup()
    renderTxNonce()

    const input = getNonceInput()
    await user.click(input)
    await waitFor(() => expect(screen.getByRole('listbox')).toBeInTheDocument())

    await user.clear(input)
    await user.type(input, '12')
    expect(input).toHaveValue('12')

    await user.click(document.body)
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'))

    expect(input).toHaveValue('12')
  })
})
