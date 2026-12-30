import type { MockedFunction } from 'vitest'
import { renderHook } from '@/tests/test-utils'
import { type PropsWithChildren } from 'react'
import { initialContext, TxFlowContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import { SlotProvider, SlotName } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { useSlotIds } from '@/components/tx-flow/slots/hooks/useSlotIds'
import ExecuteThroughRoleSlot from '../ExecuteThroughRole'
import SignSlot from '../Sign'
import ExecuteSlot from '../Execute'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { createMockSafeTransaction } from '@/tests/transactions'
import { OperationType } from '@safe-global/types-kit'
import useSafeInfo from '@/hooks/useSafeInfo'
import useIsSafeOwner from '@/hooks/useIsSafeOwner'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'

vi.mock('@/hooks/useChains', () => ({
  useCurrentChain: vi.fn(() => ({ chainId: '1', features: [] })),
  useHasFeature: vi.fn(() => true),
}))

vi.mock('@/hooks/wallets/useWallet', () => ({
  default: vi.fn(() => null),
  useSigner: vi.fn(() => null),
}))

vi.mock('@/features/counterfactual/public/hooks/useIsCounterfactualSafe', () => ({
  default: vi.fn(() => false),
}))

vi.mock('@/hooks/useIsSafeOwner', () => ({
  default: vi.fn(() => false),
}))

vi.mock('@/hooks/useSafeInfo')

vi.mock('@/components/tx/shared/hooks', () => ({
  useAlreadySigned: vi.fn(() => false),
  useImmediatelyExecutable: vi.fn(() => false),
  useValidateNonce: vi.fn(() => true),
  useTxActions: vi.fn(() => ({ signTx: vi.fn(), executeTx: vi.fn() })),
  useIsExecutionLoop: vi.fn(() => false),
}))

const safeTx = createMockSafeTransaction({
  to: '0x1',
  data: '0x',
  operation: OperationType.Call,
})

const safeInfo = extendedSafeInfoBuilder().build()
const mockUseSafeInfo = useSafeInfo as MockedFunction<typeof useSafeInfo>
const mockUseIsSafeOwner = useIsSafeOwner as MockedFunction<typeof useIsSafeOwner>

describe('ExecuteThroughRole slot registration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseSafeInfo.mockReturnValue({
      safe: { ...safeInfo, threshold: 2, nonce: 1 },
      safeAddress: safeInfo.address.value,
      safeLoading: false,
      safeLoaded: true,
      safeError: undefined,
    } as ReturnType<typeof useSafeInfo>)
    mockUseIsSafeOwner.mockReturnValue(false)
  })

  const createWrapper = (txFlowOverrides: Partial<TxFlowContextType> = {}) => {
    const Wrapper = ({ children }: PropsWithChildren) => (
      <TxFlowContext.Provider value={{ ...initialContext, ...txFlowOverrides }}>
        <SafeTxContext.Provider value={{ safeTx } as any}>
          <SlotProvider>
            <ExecuteThroughRoleSlot />
            <SignSlot />
            <ExecuteSlot />
            {children}
          </SlotProvider>
        </SafeTxContext.Provider>
      </TxFlowContext.Provider>
    )
    return Wrapper
  }

  it('registers ExecuteThroughRole in ComboSubmit slot when canExecuteThroughRole is true', () => {
    const { result } = renderHook(() => useSlotIds(SlotName.ComboSubmit), {
      wrapper: createWrapper({ canExecuteThroughRole: true }),
    })

    expect(result.current).toContain('executeThroughRole')
  })

  it('does not register ExecuteThroughRole when canExecuteThroughRole is false', () => {
    const { result } = renderHook(() => useSlotIds(SlotName.ComboSubmit), {
      wrapper: createWrapper({ canExecuteThroughRole: false }),
    })

    expect(result.current).not.toContain('executeThroughRole')
  })

  it('does not register ExecuteThroughRole when owner can execute normally', () => {
    mockUseIsSafeOwner.mockReturnValue(true)

    const { result } = renderHook(() => useSlotIds(SlotName.ComboSubmit), {
      wrapper: createWrapper({ canExecuteThroughRole: true, canExecute: true }),
    })

    expect(result.current).not.toContain('executeThroughRole')
  })

  it('registers ExecuteThroughRole for non-owner role members even when canExecute is true', () => {
    mockUseIsSafeOwner.mockReturnValue(false)

    const { result } = renderHook(() => useSlotIds(SlotName.ComboSubmit), {
      wrapper: createWrapper({ canExecuteThroughRole: true, canExecute: true }),
    })

    expect(result.current).toContain('executeThroughRole')
  })

  it('registers ExecuteThroughRole alongside Sign for non-owner role members', () => {
    mockUseIsSafeOwner.mockReturnValue(false)

    const { result } = renderHook(() => useSlotIds(SlotName.ComboSubmit), {
      wrapper: createWrapper({ canExecuteThroughRole: true, canExecute: false }),
    })

    expect(result.current).toContain('executeThroughRole')
    expect(result.current).toContain('sign')
  })

  it('does not register ExecuteThroughRole in Submit slot (must be in ComboSubmit)', () => {
    const { result } = renderHook(
      () => ({
        submitSlotIds: useSlotIds(SlotName.Submit),
        comboSlotIds: useSlotIds(SlotName.ComboSubmit),
      }),
      {
        wrapper: createWrapper({ canExecuteThroughRole: true }),
      },
    )

    // ExecuteThroughRole must be in ComboSubmit, not Submit
    expect(result.current.comboSlotIds).toContain('executeThroughRole')
    expect(result.current.submitSlotIds).not.toContain('executeThroughRole')
  })
})
