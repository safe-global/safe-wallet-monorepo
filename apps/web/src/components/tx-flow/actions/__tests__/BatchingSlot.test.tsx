import { type PropsWithChildren } from 'react'
import { renderHook } from '@/tests/test-utils'
import TxFlowProvider from '@/components/tx-flow/TxFlowProvider'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { SlotProvider, SlotName } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { useSlotIds } from '@/components/tx-flow/slots/hooks/useSlotIds'
import BatchingSlot from '../Batching'
import { createMockSafeTransaction } from '@/tests/transactions'
import { OperationType } from '@safe-global/types-kit'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import useSafeInfo from '@/hooks/useSafeInfo'
import useIsSafeOwner from '@/hooks/useIsSafeOwner'

vi.mock('@/components/tx-flow/actions/ExecuteThroughRole/ExecuteThroughRoleForm/hooks', async () => ({
  ...(await vi.importActual('@/components/tx-flow/actions/ExecuteThroughRole/ExecuteThroughRoleForm/hooks')),
  useRoles: vi.fn(() => []),
}))

vi.mock('@/hooks/useChains', () => ({
  default: vi.fn(() => ({ configs: [] })),
  useCurrentChain: vi.fn(() => ({ chainId: '1', features: [] })),
  useHasFeature: vi.fn((feature: string) => feature === 'BATCHING'),
}))

vi.mock('@/hooks/wallets/useWallet', () => ({
  default: vi.fn(() => ({ address: '0x1234567890000000000000000000000000000009', chainId: '1' })),
  useSigner: vi.fn(() => ({ address: '0x1234567890000000000000000000000000000009' })),
}))

vi.mock('@/features/counterfactual/public/hooks/useIsCounterfactualSafe', () => ({
  default: vi.fn(() => false),
}))

vi.mock('@/features/safe-shield/public/hooks/useSafeShield', async () => ({
  ...(await vi.importActual('@/features/safe-shield/public/hooks/useSafeShield')),
  useSafeShield: vi.fn(() => ({ needsRiskConfirmation: false, isRiskConfirmed: false })),
}))

vi.mock('@/hooks/useTxDetails', () => ({ default: vi.fn(() => [undefined, undefined, false]) }))

vi.mock('@/hooks/useIsSafeOwner', () => ({ default: vi.fn() }))

vi.mock('@/hooks/useProposers', () => ({ default: vi.fn(), useIsWalletProposer: vi.fn() }))

vi.mock('@/hooks/useSafeInfo')

vi.mock('@/components/tx/shared/hooks', () => ({
  useAlreadySigned: vi.fn(() => false),
  useImmediatelyExecutable: vi.fn(() => false),
  useValidateNonce: vi.fn(() => true),
  useIsExecutionLoop: vi.fn(() => false),
  useTxActions: vi.fn(),
}))

const safeTx = createMockSafeTransaction({ to: '0x1', data: '0x', operation: OperationType.Call })
const safeInfo = extendedSafeInfoBuilder().build()

const safeTxContext: SafeTxContextParams = {
  safeTx,
  setSafeTx: vi.fn(),
  setSafeMessage: vi.fn(),
  setSafeMessageHash: vi.fn(),
  setSafeTxError: vi.fn(),
  setNonce: vi.fn(),
  setNonceNeeded: vi.fn(),
  setSafeTxGas: vi.fn(),
  setTxOrigin: vi.fn(),
  isReadOnly: false,
  setFeeGasToken: vi.fn(),
}

const renderComboSubmitIds = ({ isBatch }: { isBatch: boolean }) => {
  const Wrapper = ({ children }: PropsWithChildren) => (
    <SafeTxContext.Provider value={safeTxContext}>
      <TxFlowProvider step={0} data={undefined} prevStep={vi.fn()} nextStep={vi.fn()} isBatch={isBatch}>
        <SlotProvider>
          <BatchingSlot />
          {children}
        </SlotProvider>
      </TxFlowProvider>
    </SafeTxContext.Provider>
  )

  return renderHook(() => useSlotIds(SlotName.ComboSubmit), { wrapper: Wrapper })
}

describe('Batching slot', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useSafeInfo).mockReturnValue({
      safe: safeInfo,
      safeAddress: safeInfo.address.value,
      safeLoading: false,
      safeLoaded: true,
      safeError: undefined,
    })
    vi.mocked(useIsSafeOwner).mockReturnValue(true)
  })

  it('offers Add to batch to an owner creating a transaction', () => {
    const { result } = renderComboSubmitIds({ isBatch: false })

    expect(result.current).toContain('batching')
  })

  it('does not offer Add to batch when reviewing a batch', () => {
    const { result } = renderComboSubmitIds({ isBatch: true })

    expect(result.current).not.toContain('batching')
  })
})
