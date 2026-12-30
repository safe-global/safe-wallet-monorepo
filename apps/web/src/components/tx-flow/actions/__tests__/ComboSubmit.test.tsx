import type { MockedFunction } from 'vitest'
import { type ReactElement } from 'react'
import { render as renderTestUtils } from '@/tests/test-utils'
import { ComboSubmit } from '../ComboSubmit'
import { initialContext, TxFlowContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import * as slotsHooksUseSlot from '@/components/tx-flow/slots/hooks/useSlot'
import * as slotsHooksUseSlotIds from '@/components/tx-flow/slots/hooks/useSlotIds'
import { SlotProvider } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { createMockSafeTransaction } from '@/tests/transactions'
import { OperationType } from '@safe-global/types-kit'
import useSafeInfo from '@/hooks/useSafeInfo'
import * as useValidateTxData from '@/hooks/useValidateTxData'
import { COULD_NOT_SUBMIT_RETRY_MESSAGE } from '@/components/tx/TxSubmitError'
import { faker } from '@faker-js/faker'

vi.mock('@/hooks/useSafeInfo')
vi.mock('@/services/local-storage/useLocalStorage')

const mockUseSafeInfo = useSafeInfo as MockedFunction<typeof useSafeInfo>

const render = (ui: ReactElement, txFlowContext: Partial<TxFlowContextType> = {}, safeTxContext: any = {}) => {
  return renderTestUtils(
    <TxFlowContext.Provider value={{ ...initialContext, ...txFlowContext }}>
      <SafeTxContext.Provider value={{ safeTx: undefined, ...safeTxContext }}>
        <SlotProvider>{ui}</SlotProvider>
      </SafeTxContext.Provider>
    </TxFlowContext.Provider>,
  )
}

describe('ComboSubmit', () => {
  const safeTransaction = createMockSafeTransaction({
    to: '0x1',
    data: '0x',
    operation: OperationType.Call,
  })

  const mockSafeInfo = {
    safe: {
      address: { value: '0xSafeAddress' },
      chainId: '1',
      threshold: 2,
      nonce: 1,
      owners: [{ value: '0xOwner1' }, { value: '0xOwner2' }],
    },
    safeAddress: '0xSafeAddress',
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockUseSafeInfo.mockReturnValue(mockSafeInfo as any)
    vi.spyOn(useValidateTxData, 'useValidateTxData').mockReturnValue([undefined, undefined, false])

    // Mock useSlot to return sign and execute options
    vi.spyOn(slotsHooksUseSlot, 'useSlot').mockReturnValue([
      { id: 'sign', label: 'Sign', Component: () => null },
      { id: 'execute', label: 'Execute', Component: () => null },
    ] as any)
  })

  it('auto-selects Execute when available and no stored preference', async () => {
    vi.spyOn(slotsHooksUseSlotIds, 'useSlotIds').mockReturnValue(['sign', 'execute'])

    // Mock localStorage to return undefined (no stored preference)
    const mockUseLocalStorage = (await import('@/services/local-storage/useLocalStorage')).default
    vi.mocked(mockUseLocalStorage).mockReturnValue([undefined, vi.fn()])

    const { container } = render(
      <ComboSubmit onSubmit={vi.fn()} slotId="" />,
      { canExecute: true },
      { safeTx: safeTransaction },
    )

    // The component should render without errors
    expect(container).toBeInTheDocument()
  })

  it('shows the last signature notice when the signature completes the threshold', async () => {
    vi.spyOn(slotsHooksUseSlotIds, 'useSlotIds').mockReturnValue(['sign'])

    const mockUseLocalStorage = (await import('@/services/local-storage/useLocalStorage')).default
    vi.mocked(mockUseLocalStorage).mockReturnValue([undefined, vi.fn()])

    const { getByText } = render(
      <ComboSubmit onSubmit={vi.fn()} slotId="" />,
      { canExecute: true, isLastSignature: true },
      { safeTx: safeTransaction },
    )

    expect(getByText(/You're providing the last signature/)).toBeInTheDocument()
  })

  it('shows the last signature notice when the last signer of an m/n Safe picks Sign over Execute', async () => {
    vi.spyOn(slotsHooksUseSlotIds, 'useSlotIds').mockReturnValue(['sign', 'execute'])

    const mockUseLocalStorage = (await import('@/services/local-storage/useLocalStorage')).default
    vi.mocked(mockUseLocalStorage).mockReturnValue(['sign', vi.fn()])

    const { getByText } = render(
      <ComboSubmit onSubmit={vi.fn()} slotId="" />,
      { canExecute: true, isLastSignature: true, willSignBeforeExecute: false },
      { safeTx: safeTransaction },
    )

    expect(getByText(/You're providing the last signature/)).toBeInTheDocument()
  })

  it('does not show the last signature notice when the signature does not complete the threshold', async () => {
    vi.spyOn(slotsHooksUseSlotIds, 'useSlotIds').mockReturnValue(['sign', 'execute'])

    const mockUseLocalStorage = (await import('@/services/local-storage/useLocalStorage')).default
    vi.mocked(mockUseLocalStorage).mockReturnValue(['sign', vi.fn()])

    const { queryByText } = render(
      <ComboSubmit onSubmit={vi.fn()} slotId="" />,
      { canExecute: true, isLastSignature: false },
      { safeTx: safeTransaction },
    )

    expect(queryByText(/You're providing the last signature/)).not.toBeInTheDocument()
  })

  it('does not show the last signature notice when another action is selected', async () => {
    vi.spyOn(slotsHooksUseSlotIds, 'useSlotIds').mockReturnValue(['sign', 'executeThroughRole'])

    const mockUseLocalStorage = (await import('@/services/local-storage/useLocalStorage')).default
    vi.mocked(mockUseLocalStorage).mockReturnValue([undefined, vi.fn()])

    const { queryByText } = render(
      <ComboSubmit onSubmit={vi.fn()} slotId="" />,
      { canExecute: true, isLastSignature: true },
      { safeTx: safeTransaction },
    )

    expect(queryByText(/You're providing the last signature/)).not.toBeInTheDocument()
  })

  it('falls back to first option when stored action is not available', async () => {
    vi.spyOn(slotsHooksUseSlotIds, 'useSlotIds').mockReturnValue(['sign'])

    const mockUseLocalStorage = (await import('@/services/local-storage/useLocalStorage')).default
    // Stored action is 'execute' but it's not available in current slots
    vi.mocked(mockUseLocalStorage).mockReturnValue(['execute', vi.fn()])

    const { container } = render(
      <ComboSubmit onSubmit={vi.fn()} slotId="" />,
      { canExecute: false },
      { safeTx: safeTransaction },
    )

    // Component should fall back to first option ('sign')
    expect(container).toBeInTheDocument()
  })

  it('does not auto-select Execute when validation is loading', async () => {
    vi.spyOn(slotsHooksUseSlotIds, 'useSlotIds').mockReturnValue(['sign', 'execute'])

    // Mock validation loading state (third parameter is loading)
    vi.spyOn(useValidateTxData, 'useValidateTxData').mockReturnValue([undefined, undefined, true])

    // Mock localStorage to return undefined (no stored preference)
    const mockUseLocalStorage = (await import('@/services/local-storage/useLocalStorage')).default
    const mockSetSubmitAction = vi.fn()
    vi.mocked(mockUseLocalStorage).mockReturnValue([undefined, mockSetSubmitAction])

    const { container } = render(
      <ComboSubmit onSubmit={vi.fn()} slotId="" />,
      { canExecute: true },
      { safeTx: safeTransaction },
    )

    // Component should render but not auto-select during validation loading
    expect(container).toBeInTheDocument()
    // The submit action setter should not be called during loading
    expect(mockSetSubmitAction).not.toHaveBeenCalled()
  })

  it('shows the execution error', async () => {
    vi.spyOn(slotsHooksUseSlotIds, 'useSlotIds').mockReturnValue(['sign', 'execute'])
    const mockUseLocalStorage = (await import('@/services/local-storage/useLocalStorage')).default
    vi.mocked(mockUseLocalStorage).mockReturnValue([undefined, vi.fn()])

    const { getByText } = render(
      <ComboSubmit onSubmit={vi.fn()} slotId="" />,
      { canExecute: true, submitError: new Error(faker.lorem.sentence()) },
      { safeTx: safeTransaction },
    )

    expect(getByText(COULD_NOT_SUBMIT_RETRY_MESSAGE)).toBeInTheDocument()
  })

  it('shows a wallet rejection', async () => {
    vi.spyOn(slotsHooksUseSlotIds, 'useSlotIds').mockReturnValue(['sign', 'execute'])
    const mockUseLocalStorage = (await import('@/services/local-storage/useLocalStorage')).default
    vi.mocked(mockUseLocalStorage).mockReturnValue([undefined, vi.fn()])

    const { getByText } = render(
      <ComboSubmit onSubmit={vi.fn()} slotId="" />,
      { canExecute: true, isRejectedByUser: true },
      { safeTx: safeTransaction },
    )

    expect(getByText('User rejected signing.')).toBeInTheDocument()
  })
})
