import type { MockedFunction } from 'vitest'
import { type PropsWithChildren, type ReactElement } from 'react'
import { fireEvent, render, renderHook, waitFor } from '@/tests/test-utils'
import TxFlowProvider from '@/components/tx-flow/TxFlowProvider'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { SlotProvider, SlotName } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import { useSlotIds } from '@/components/tx-flow/slots/hooks/useSlotIds'
import ProposeSlot from '../Propose'
import ProposerForm from '../Propose/ProposerForm'
import SignSlot from '../Sign'
import ExecuteSlot from '../Execute'
import { createMockSafeTransaction } from '@/tests/transactions'
import { OperationType } from '@safe-global/types-kit'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import useSafeInfo from '@/hooks/useSafeInfo'
import useIsSafeOwner from '@/hooks/useIsSafeOwner'
import { useIsWalletProposer } from '@/hooks/useProposers'
import { useTxActions } from '@/components/tx/shared/hooks'
import { getTxOrigin } from '@/utils/transactions'

vi.mock('@/components/tx-flow/actions/ExecuteThroughRole/ExecuteThroughRoleForm/hooks', async () => ({
  ...(await vi.importActual('@/components/tx-flow/actions/ExecuteThroughRole/ExecuteThroughRoleForm/hooks')),
  useRoles: vi.fn(() => []),
}))

vi.mock('@/hooks/useChains', () => ({
  default: vi.fn(() => ({ configs: [] })),
  useCurrentChain: vi.fn(() => ({ chainId: '1', features: [] })),
  useHasFeature: vi.fn(() => false),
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

vi.mock('@/components/common/CheckWallet', () => ({
  default: ({ children }: { children: (ok: boolean) => ReactElement }) => children(true),
}))

const TX_ORIGIN = getTxOrigin({ url: 'https://apps.safe.global/tx-builder', name: 'Transaction Builder' })

const safeTx = createMockSafeTransaction({ to: '0x1', data: '0x', operation: OperationType.Call })
const safeInfo = extendedSafeInfoBuilder().build()

const mockUseSafeInfo = useSafeInfo as MockedFunction<typeof useSafeInfo>
const mockUseIsSafeOwner = useIsSafeOwner as MockedFunction<typeof useIsSafeOwner>
const mockUseIsWalletProposer = useIsWalletProposer as MockedFunction<typeof useIsWalletProposer>
const mockUseTxActions = useTxActions as MockedFunction<typeof useTxActions>

const signProposerTx = vi.fn()

const safeTxContext: SafeTxContextParams = {
  safeTx,
  setSafeTx: vi.fn(),
  setSafeMessage: vi.fn(),
  setSafeMessageHash: vi.fn(),
  setSafeTxError: vi.fn(),
  setNonce: vi.fn(),
  setNonceNeeded: vi.fn(),
  setSafeTxGas: vi.fn(),
  txOrigin: TX_ORIGIN,
  setTxOrigin: vi.fn(),
  isReadOnly: false,
  setFeeGasToken: vi.fn(),
}

describe('Propose slot', () => {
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
    mockUseIsWalletProposer.mockReturnValue(false)
    mockUseTxActions.mockReturnValue({ signProposerTx } as unknown as ReturnType<typeof useTxActions>)
  })

  const createWrapper = ({ txId, isExecutable }: { txId?: string; isExecutable?: boolean } = {}) => {
    const Wrapper = ({ children }: PropsWithChildren) => (
      <SafeTxContext.Provider value={safeTxContext}>
        <TxFlowProvider
          step={0}
          data={undefined}
          prevStep={vi.fn()}
          nextStep={vi.fn()}
          txId={txId}
          isExecutable={isExecutable}
        >
          <SlotProvider>
            <ProposeSlot />
            <SignSlot />
            <ExecuteSlot />
            {children}
          </SlotProvider>
        </TxFlowProvider>
      </SafeTxContext.Provider>
    )
    return Wrapper
  }

  const renderSlotIds = (wrapperProps?: Parameters<typeof createWrapper>[0]) =>
    renderHook(
      () => ({
        submit: useSlotIds(SlotName.Submit),
        comboSubmit: useSlotIds(SlotName.ComboSubmit),
      }),
      { wrapper: createWrapper(wrapperProps) },
    )

  it('registers Propose for a proposer who is not a signer', () => {
    mockUseIsWalletProposer.mockReturnValue(true)

    const { result } = renderSlotIds()

    expect(result.current.submit).toContain('propose')
    expect(result.current.comboSubmit).not.toContain('sign')
  })

  it('does not register Propose for a signer who is also a proposer', () => {
    mockUseIsSafeOwner.mockReturnValue(true)
    mockUseIsWalletProposer.mockReturnValue(true)

    const { result } = renderSlotIds()

    expect(result.current.submit).not.toContain('propose')
    expect(result.current.comboSubmit).toContain('sign')
  })

  it('does not register Propose for a wallet that is neither a signer nor a proposer', () => {
    const { result } = renderSlotIds()

    expect(result.current.submit).not.toContain('propose')
  })

  it('does not register Propose when confirming an existing transaction', () => {
    mockUseIsWalletProposer.mockReturnValue(true)

    const { result } = renderSlotIds({ txId: 'multisig_0x1_0x2' })

    expect(result.current.submit).not.toContain('propose')
  })

  it('never offers Execute to a proposer, even for an executable transaction', () => {
    mockUseIsWalletProposer.mockReturnValue(true)

    const { result } = renderSlotIds({ isExecutable: true })

    expect(result.current.submit).toContain('propose')
    expect(result.current.comboSubmit).not.toContain('execute')
  })

  describe('ProposerForm', () => {
    it('proposes the transaction with the Safe App origin', async () => {
      signProposerTx.mockResolvedValue('multisig_0x1_0x2')
      const onSubmit = vi.fn()

      const { getByTestId } = render(<ProposerForm safeTx={safeTx} origin={TX_ORIGIN} onSubmit={onSubmit} />)

      fireEvent.click(getByTestId('sign-btn'))

      await waitFor(() => {
        expect(signProposerTx).toHaveBeenCalledWith(safeTx, TX_ORIGIN)
        expect(onSubmit).toHaveBeenCalledWith('multisig_0x1_0x2')
      })
    })

    it('disables the submit button while the transaction is not built yet', () => {
      const { getByTestId } = render(<ProposerForm origin={TX_ORIGIN} onSubmit={vi.fn()} />)

      expect(getByTestId('sign-btn')).toBeDisabled()
    })
  })
})
