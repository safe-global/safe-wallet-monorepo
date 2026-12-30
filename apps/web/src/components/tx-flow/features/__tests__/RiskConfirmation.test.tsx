import type { MockedFunction } from 'vitest'
import { render, renderHook, screen } from '@/tests/test-utils'
import { type PropsWithChildren } from 'react'
import { SlotProvider, SlotName } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { useSlotIds } from '@/components/tx-flow/slots/hooks/useSlotIds'
import RiskConfirmationSlot, { RiskConfirmation } from '../RiskConfirmation'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSafeShield } from '@/features/safe-shield/public/hooks/useSafeShield'
import { useHasFeature } from '@/hooks/useChains'

vi.mock('@/hooks/useChains', () => ({
  useCurrentChain: vi.fn(() => ({ chainId: '1', features: [] })),
  useHasFeature: vi.fn(() => false),
}))

vi.mock('@/features/safe-shield/public/hooks/useSafeShield', async () => ({
  ...(await vi.importActual('@/features/safe-shield/public/hooks/useSafeShield')),
  useSafeShield: vi.fn(),
}))

const mockUseSafeShield = useSafeShield as MockedFunction<typeof useSafeShield>
const mockUseHasFeature = useHasFeature as MockedFunction<typeof useHasFeature>

const createWrapper = () => {
  const Wrapper = ({ children }: PropsWithChildren) => (
    <SafeTxContext.Provider value={{ safeTx: undefined } as any}>
      <SlotProvider>
        <RiskConfirmationSlot />
        {children}
      </SlotProvider>
    </SafeTxContext.Provider>
  )
  return Wrapper
}

describe('RiskConfirmation slot registration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('registers the checkbox when risk confirmation is needed, regardless of chain feature flags', () => {
    // Submit buttons block on needsRiskConfirmation unconditionally, so the checkbox must not be
    // gated on a chain flag — otherwise submission can deadlock with no way to confirm.
    mockUseHasFeature.mockReturnValue(false)
    mockUseSafeShield.mockReturnValue({
      needsRiskConfirmation: true,
      isRiskConfirmed: false,
      setIsRiskConfirmed: vi.fn(),
    } as unknown as ReturnType<typeof useSafeShield>)

    const { result } = renderHook(() => useSlotIds(SlotName.Footer), {
      wrapper: createWrapper(),
    })

    expect(result.current).toContain('riskConfirmation')
  })

  it('does not register the checkbox when no risk confirmation is needed', () => {
    mockUseSafeShield.mockReturnValue({
      needsRiskConfirmation: false,
      isRiskConfirmed: false,
      setIsRiskConfirmed: vi.fn(),
    } as unknown as ReturnType<typeof useSafeShield>)

    const { result } = renderHook(() => useSlotIds(SlotName.Footer), {
      wrapper: createWrapper(),
    })

    expect(result.current).not.toContain('riskConfirmation')
  })
})

describe('RiskConfirmation', () => {
  const mockRiskState = (needsRiskConfirmation: boolean) =>
    mockUseSafeShield.mockReturnValue({
      needsRiskConfirmation,
      isRiskConfirmed: false,
      setIsRiskConfirmed: vi.fn(),
    } as unknown as ReturnType<typeof useSafeShield>)

  it('names the subject that the user confirms', () => {
    mockRiskState(true)

    render(<RiskConfirmation subject="transaction" />)

    expect(
      screen.getByText('I understand the risks and would like to proceed with this transaction.'),
    ).toBeInTheDocument()
  })

  it('renders nothing when no risk confirmation is needed', () => {
    mockRiskState(false)

    render(<RiskConfirmation subject="transaction" />)

    expect(screen.queryByTestId('risk-confirmation-checkbox')).not.toBeInTheDocument()
  })
})
