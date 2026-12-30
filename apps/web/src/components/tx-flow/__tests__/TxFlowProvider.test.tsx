import { type PropsWithChildren, useContext } from 'react'
import { act, renderHook, waitFor } from '@/tests/test-utils'
import TxFlowProvider, { TxFlowContext } from '../TxFlowProvider'
import { faker } from '@faker-js/faker'
import type { SafeTransaction } from '@safe-global/types-kit'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { useSigner } from '@/hooks/wallets/useWallet'
import * as useSafeInfoHook from '@/hooks/useSafeInfo'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { safeSignatureBuilder, safeTxBuilder } from '@/tests/builders/safeTx'
import { useAlreadySigned } from '@/components/tx/shared/hooks'
import * as walletUtils from '@/utils/wallets'
import { trackTxEvents } from '@/components/tx/shared/tracking'
import type { DeclaredAttribution } from '@safe-global/utils/utils/declaredAttribution'
import { declaredAttributionBuilder } from '@/tests/builders/declaredAttribution'
import { useIsWorkspacePro } from '@/features/tx-notes/public/hooks/useIsWorkspacePro'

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
  default: vi.fn(),
  useSigner: vi.fn(() => undefined),
}))

vi.mock('@/features/counterfactual/public/hooks/useIsCounterfactualSafe', () => ({
  default: vi.fn(() => false),
}))

vi.mock('@/features/safe-shield/public/hooks/useSafeShield', async () => ({
  ...(await vi.importActual('@/features/safe-shield/public/hooks/useSafeShield')),
  useSafeShield: vi.fn(() => ({ needsRiskConfirmation: false, isRiskConfirmed: false })),
}))

vi.mock('@/hooks/useTxDetails', () => ({ default: vi.fn(() => [undefined, undefined, false]) }))

vi.mock('@/features/tx-notes/public/hooks/useIsWorkspacePro', () => ({ useIsWorkspacePro: vi.fn() }))

vi.mock('@/hooks/useIsSafeOwner', () => ({ default: vi.fn(() => true) }))

vi.mock('@/hooks/useProposers', () => ({
  default: vi.fn(),
  useIsWalletProposer: vi.fn(() => false),
}))

vi.mock('@/components/tx/shared/hooks', () => ({
  useAlreadySigned: vi.fn(() => false),
  useImmediatelyExecutable: vi.fn(() => true),
  useValidateNonce: vi.fn(() => true),
  useIsExecutionLoop: vi.fn(() => false),
  useTxActions: vi.fn(),
}))

vi.mock('@safe-global/store/gateway/AUTO_GENERATED/transactions', async () => ({
  ...(await vi.importActual('@safe-global/store/gateway/AUTO_GENERATED/transactions')),
  useLazyTransactionsGetTransactionByIdV1Query: vi.fn(() => [vi.fn().mockResolvedValue({ data: undefined })]),
}))

vi.mock('@/components/tx/shared/tracking', async () => ({
  ...(await vi.importActual('@/components/tx/shared/tracking')),
  trackTxEvents: vi.fn(),
}))

describe('TxFlowProvider', () => {
  const createSafeTx = (signatureCount: number) => {
    const signatures = Array.from({ length: signatureCount }, () => safeSignatureBuilder().build())
    return safeTxBuilder()
      .with({ signatures: new Map(signatures.map((signature) => [signature.signer, signature])) })
      .build()
  }

  const renderContext = ({
    txId,
    onContinueToExecute,
    isExecutable,
    isBatchable,
    isBatch,
    declared,
    safeTx,
  }: {
    txId?: string
    onContinueToExecute?: (txId: string) => void
    isExecutable?: boolean
    isBatchable?: boolean
    isBatch?: boolean
    declared?: DeclaredAttribution
    safeTx?: SafeTransaction
  }) => {
    const Wrapper = ({ children }: PropsWithChildren) => (
      <SafeTxContext.Provider value={{ safeTx } as SafeTxContextParams}>
        <TxFlowProvider
          step={0}
          data={undefined}
          prevStep={vi.fn()}
          nextStep={vi.fn()}
          txId={txId}
          onContinueToExecute={onContinueToExecute}
          isExecutable={isExecutable}
          isBatchable={isBatchable}
          isBatch={isBatch}
          declared={declared}
        >
          {children}
        </TxFlowProvider>
      </SafeTxContext.Provider>
    )
    return renderHook(() => useContext(TxFlowContext), { wrapper: Wrapper })
  }

  it('exposes the signed transaction id while still treating the flow as a creation', () => {
    const signedTxId = `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`
    const onContinueToExecute = vi.fn()
    const { result } = renderContext({ onContinueToExecute })

    expect(result.current.txId).toBeUndefined()
    expect(result.current.isCreation).toBe(true)

    act(() => result.current.continueToExecute(signedTxId))

    expect(onContinueToExecute).toHaveBeenCalledWith(signedTxId)
    expect(result.current.txId).toBe(signedTxId)
    expect(result.current.isCreation).toBe(true)
    expect(result.current.canExecute).toBe(true)
  })

  it.each([true, false])('exposes isBatchable=%s from the flow to the context', (isBatchable) => {
    const { result } = renderContext({ isBatchable })

    expect(result.current.isBatchable).toBe(isBatchable)
  })

  it('declares an in-app flow as a native transfer', () => {
    const { result } = renderContext({})

    expect(result.current.declared).toEqual({ channel: 'NATIVE_TRANSFER' })
  })

  it('declares a batch as a native batch', () => {
    const { result } = renderContext({ isBatch: true })

    expect(result.current.declared).toEqual({ channel: 'NATIVE_BATCH' })
  })

  it('declares the source the flow was opened with', () => {
    const declared = declaredAttributionBuilder().build()

    const { result } = renderContext({ declared, isBatch: true })

    expect(result.current.declared).toEqual(declared)
  })

  it('keeps the id of an existing transaction when continuing to execute', () => {
    const existingTxId = `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`
    const { result } = renderContext({ txId: existingTxId })

    act(() => result.current.continueToExecute(existingTxId))

    expect(result.current.txId).toBe(existingTxId)
    expect(result.current.isCreation).toBe(false)
  })

  it('executes the new transaction when signing an existing one proposed a new id', () => {
    const proposalId = `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`
    const newTxId = `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`
    const { result } = renderContext({ txId: proposalId })

    act(() => result.current.continueToExecute(newTxId))

    expect(result.current.txId).toBe(newTxId)
    expect(result.current.isCreation).toBe(false)
  })

  it('should, when a flow disables the submit, report the submit as disabled', () => {
    const { result } = renderContext({})

    act(() => result.current.setIsSubmitDisabled(true))

    expect(result.current.isSubmitDisabled).toBe(true)
  })

  it('should, when a flow enables the submit again, report the submit as enabled', () => {
    const { result } = renderContext({})
    act(() => result.current.setIsSubmitDisabled(true))

    act(() => result.current.setIsSubmitDisabled(false))

    expect(result.current.isSubmitDisabled).toBe(false)
  })

  describe('trackTxEvent', () => {
    const buildTxId = () => `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`
    const isCreationArg = () => vi.mocked(trackTxEvents).mock.calls[0][1]

    beforeEach(() => {
      vi.mocked(trackTxEvents).mockClear()
    })

    it('tracks a new tx as a creation', async () => {
      const { result } = renderContext({})

      act(() => {
        result.current.trackTxEvent(buildTxId(), true)
      })

      await waitFor(() => expect(isCreationArg()).toBe(true))
    })

    it('does not track the execute step after signing a new tx as a second creation', async () => {
      const signedTxId = buildTxId()
      const { result } = renderContext({})

      act(() => result.current.continueToExecute(signedTxId))
      act(() => {
        result.current.trackTxEvent(signedTxId, true)
      })

      await waitFor(() => expect(isCreationArg()).toBe(false))
      expect(result.current.isCreation).toBe(true)
    })

    it('does not track an existing tx as a creation', async () => {
      const existingTxId = buildTxId()
      const { result } = renderContext({ txId: existingTxId })

      act(() => {
        result.current.trackTxEvent(existingTxId, true)
      })

      await waitFor(() => expect(isCreationArg()).toBe(false))
    })

    it('reports a sponsored execution as sponsored, from the payer the user picked', async () => {
      const gasPaymentSourceArg = () => vi.mocked(trackTxEvents).mock.calls[0][9]
      const { result } = renderContext({})

      act(() => result.current.setGasPaymentOption('FREE_DAILY_LIMIT'))
      act(() => {
        result.current.trackTxEvent(buildTxId(), true)
      })

      await waitFor(() => expect(gasPaymentSourceArg()).toBe('sponsored'))
    })

    it.each([true, false, undefined])('reports whether the Workspace is on Pro as %s', async (isWorkspacePro) => {
      const IS_WORKSPACE_PRO_ARG = 11
      const isWorkspaceProArg = () => vi.mocked(trackTxEvents).mock.calls[0][IS_WORKSPACE_PRO_ARG]
      vi.mocked(useIsWorkspacePro).mockReturnValue(isWorkspacePro)
      const { result } = renderContext({})

      act(() => {
        result.current.trackTxEvent(buildTxId(), true)
      })

      await waitFor(() => expect(trackTxEvents).toHaveBeenCalled())
      expect(isWorkspaceProArg()).toBe(isWorkspacePro)
    })
  })

  describe('with the in-app nested Safe signer', () => {
    beforeEach(() => {
      vi.mocked(useSigner).mockReturnValue({
        address: faker.finance.ethereumAddress(),
        chainId: '1',
        provider: null,
        isSafe: true,
      })
      vi.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safe: { ...extendedSafeInfoBuilder().build(), threshold: 1 },
        safeAddress: faker.finance.ethereumAddress(),
        safeLoaded: true,
        safeLoading: false,
      })
    })

    afterEach(() => {
      vi.mocked(useSigner).mockReturnValue(null)
      vi.restoreAllMocks()
    })

    it('does not offer execution of a new unsigned tx', () => {
      const { result } = renderContext({ safeTx: createSafeTx(0) })

      expect(result.current.canExecute).toBe(false)
      expect(result.current.willExecute).toBe(false)
      expect(result.current.willSignBeforeExecute).toBe(false)
    })

    it('does not offer execution of an existing tx still missing signatures', () => {
      const existingTxId = `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`
      const { result } = renderContext({ txId: existingTxId, isExecutable: true, safeTx: createSafeTx(0) })

      expect(result.current.canExecute).toBe(false)
    })

    it('does not offer execution to the last signer of an m/n Safe', () => {
      vi.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safe: { ...extendedSafeInfoBuilder().build(), threshold: 2 },
        safeAddress: faker.finance.ethereumAddress(),
        safeLoaded: true,
        safeLoading: false,
      })
      const existingTxId = `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`
      const { result } = renderContext({ txId: existingTxId, isExecutable: true, safeTx: createSafeTx(1) })

      expect(result.current.canExecute).toBe(false)
      expect(result.current.willSignBeforeExecute).toBe(false)
    })

    it('offers execution of a fully signed tx', () => {
      const existingTxId = `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`
      const { result } = renderContext({ txId: existingTxId, isExecutable: true, safeTx: createSafeTx(1) })

      expect(result.current.canExecute).toBe(true)
    })
  })

  describe('with an EOA signer', () => {
    const existingTxId = `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`
    const mockThreshold = (threshold: number) =>
      vi.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safe: { ...extendedSafeInfoBuilder().build(), threshold },
        safeAddress: faker.finance.ethereumAddress(),
        safeLoaded: true,
        safeLoading: false,
      })

    const settleSmartContractCheck = () => act(async () => {})

    beforeEach(() => {
      vi.spyOn(walletUtils, 'isSmartContractWallet').mockResolvedValue(false)
      vi.mocked(useSigner).mockReturnValue({
        address: faker.finance.ethereumAddress(),
        chainId: '1',
        provider: null,
        isSafe: false,
      })
    })

    afterEach(() => {
      vi.mocked(useSigner).mockReturnValue(null)
      vi.mocked(useAlreadySigned).mockReturnValue(false)
      vi.restoreAllMocks()
    })

    it('signs before executing a new unsigned tx on a 1/n Safe', async () => {
      mockThreshold(1)
      const { result } = renderContext({ safeTx: createSafeTx(0) })

      await waitFor(() => expect(result.current.willSignBeforeExecute).toBe(true))
    })

    it('executes directly when the signature completes the threshold of an m/n Safe', async () => {
      mockThreshold(3)
      const { result } = renderContext({ txId: existingTxId, isExecutable: true, safeTx: createSafeTx(2) })

      await settleSmartContractCheck()
      expect(result.current.canExecute).toBe(true)
      expect(result.current.isLastSignature).toBe(true)
      expect(result.current.willSignBeforeExecute).toBe(false)
    })

    it('does not sign before executing an m/n tx that is still missing other signatures', async () => {
      mockThreshold(3)
      const { result } = renderContext({ txId: existingTxId, isExecutable: false, safeTx: createSafeTx(1) })

      await settleSmartContractCheck()
      expect(result.current.willSignBeforeExecute).toBe(false)
    })

    it('does not sign before executing an m/n tx the signer already signed', async () => {
      mockThreshold(3)
      vi.mocked(useAlreadySigned).mockReturnValue(true)
      const { result } = renderContext({ txId: existingTxId, isExecutable: true, safeTx: createSafeTx(2) })

      await settleSmartContractCheck()
      expect(result.current.willSignBeforeExecute).toBe(false)
    })

    it('does not sign before executing a fully signed m/n tx', async () => {
      mockThreshold(3)
      const { result } = renderContext({ txId: existingTxId, isExecutable: true, safeTx: createSafeTx(3) })

      await settleSmartContractCheck()
      expect(result.current.willSignBeforeExecute).toBe(false)
      expect(result.current.canExecute).toBe(true)
    })

    it('offers direct execution to a smart-contract last signer on an m/n Safe', async () => {
      mockThreshold(3)
      vi.spyOn(walletUtils, 'isSmartContractWallet').mockResolvedValue(true)
      const { result } = renderContext({ txId: existingTxId, isExecutable: true, safeTx: createSafeTx(2) })

      await settleSmartContractCheck()
      expect(result.current.canExecute).toBe(true)
      expect(result.current.willSignBeforeExecute).toBe(false)
    })

    it('does not offer execution of a new unsigned tx to a smart-contract signer on a 1/n Safe', async () => {
      mockThreshold(1)
      vi.spyOn(walletUtils, 'isSmartContractWallet').mockResolvedValue(true)
      const { result } = renderContext({ safeTx: createSafeTx(0) })

      await waitFor(() => expect(result.current.canExecute).toBe(false))
      expect(result.current.willSignBeforeExecute).toBe(false)
    })

    it('offers execution of a fully signed tx to a smart-contract signer', async () => {
      mockThreshold(3)
      vi.spyOn(walletUtils, 'isSmartContractWallet').mockResolvedValue(true)
      const { result } = renderContext({ txId: existingTxId, isExecutable: true, safeTx: createSafeTx(3) })

      await settleSmartContractCheck()
      expect(result.current.canExecute).toBe(true)
    })
  })

  describe('with a Safe connected as the wallet over WalletConnect', () => {
    const existingTxId = `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`

    beforeEach(() => {
      vi.mocked(useSigner).mockReturnValue({
        address: faker.finance.ethereumAddress(),
        chainId: '1',
        provider: null,
        isConnectedSafe: true,
        threshold: 1,
      })
      vi.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safe: { ...extendedSafeInfoBuilder().build(), threshold: 1 },
        safeAddress: faker.finance.ethereumAddress(),
        safeLoaded: true,
        safeLoading: false,
      })
    })

    afterEach(() => {
      vi.mocked(useSigner).mockReturnValue(null)
      vi.restoreAllMocks()
    })

    it('does not offer execution of a new unsigned tx', () => {
      const { result } = renderContext({ safeTx: createSafeTx(0) })

      expect(result.current.canExecute).toBe(false)
      expect(result.current.willExecute).toBe(false)
      expect(result.current.willSignBeforeExecute).toBe(false)
    })

    it('does not offer execution of an existing tx still missing signatures', () => {
      const { result } = renderContext({ txId: existingTxId, isExecutable: true, safeTx: createSafeTx(0) })

      expect(result.current.canExecute).toBe(false)
    })

    it('offers execution of a fully signed tx', () => {
      const { result } = renderContext({ txId: existingTxId, isExecutable: true, safeTx: createSafeTx(1) })

      expect(result.current.canExecute).toBe(true)
    })
  })
})
