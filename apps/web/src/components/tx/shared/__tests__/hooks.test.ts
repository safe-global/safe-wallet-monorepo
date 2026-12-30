import { extendedSafeInfoBuilder, safeInfoBuilder } from '@/tests/builders/safe'
import { render, renderHook, waitFor } from '@/tests/test-utils'
import { zeroPadValue } from 'ethers'
import { faker } from '@faker-js/faker'
import { createSafeTx } from '@/tests/builders/safeTx'
import { type ConnectedWallet } from '@/hooks/wallets/useOnboard'
import * as useSafeInfoHook from '@/hooks/useSafeInfo'
import * as wallet from '@/hooks/wallets/useWallet'
import * as walletHooks from '@/utils/wallets'
import * as pending from '@/hooks/usePendingTxs'
import * as txSender from '@/services/tx/tx-sender/dispatch'
import * as onboardHooks from '@/hooks/wallets/useOnboard'
import { type OnboardAPI } from '@web3-onboard/core'
import { createElement } from 'react'
import {
  useAlreadySigned,
  useImmediatelyExecutable,
  useIsExecutionLoop,
  useRecommendedNonce,
  useTxActions,
  useValidateNonce,
} from '../hooks'
import * as recommendedNonce from '@/services/tx/tx-sender/recommendedNonce'
import { defaultSafeInfo } from '@safe-global/store/slices/SafeInfo/utils'
import { chainBuilder } from '@/tests/builders/chains'
import * as useChains from '@/hooks/useChains'
import { FEATURES } from '@safe-global/utils/utils/chains'
import { MockEip1193Provider } from '@/tests/mocks/providers'
import { type SignerWallet } from '@/components/common/WalletProvider/WalletContext'
import { type NestedWallet } from '@/utils/nested-safe-wallet'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { declaredAttributionBuilder } from '@/tests/builders/declaredAttribution'
import { workspaceNoteProposalBuilder } from '@/tests/builders/workspaceNote'
import { TxFlowContext, initialContext, type TxFlowContextType } from '@/components/tx-flow/TxFlowProvider'
import { type NestedTxEnvelope } from '@/services/tx/nestedTxEnvelope'
import { FeePayerContext } from '@/components/tx-flow/FeePayerContext'
import type { GasPayerSelection } from '@/features/fee-payment/public/hooks/useGasPayerSelection'

const chainInfo = chainBuilder().with({ chainId: '1' }).build()

// The GS026 pre-checks have their own suite (services/tx/__tests__/executionPreChecks.test.ts);
// these tests exercise the dispatch orchestration, where the mocked wallet is not
// an owner of the mocked Safe and would otherwise be blocked by NOT_SIGNER.
const mockGetWorkspaceNote = jest.fn()
jest.mock('@/features/tx-notes/public/hooks/useWorkspaceNoteDraft', () => ({
  ...jest.requireActual('@/features/tx-notes/public/hooks/useWorkspaceNoteDraft'),
  useGetWorkspaceNoteProposal: () => mockGetWorkspaceNote,
}))

jest.mock('@/services/tx/executionPreChecks', () => ({
  ...jest.requireActual('@/services/tx/executionPreChecks'),
  runExecutionPreChecks: jest.fn(() => Promise.resolve()),
}))

const mockResolveFeeParams = jest.fn()
jest.mock('@/features/fee-payment/services/resolveFeeParams', () => ({
  resolveFeeParams: (...args: unknown[]) => mockResolveFeeParams(...args),
}))
const mockFeatureResolve = (resolve: jest.Mock) => mockResolveFeeParams.mockImplementation(resolve)

describe('SignOrExecute hooks', () => {
  const extendedSafeInfo = extendedSafeInfoBuilder().build()

  beforeEach(() => {
    jest.clearAllMocks()
    mockGetWorkspaceNote.mockReturnValue(undefined)

    // Onboard
    jest.spyOn(onboardHooks, 'default').mockReturnValue({
      setChain: jest.fn(),
      state: {
        get: () => ({
          wallets: [
            {
              label: 'MetaMask',
              accounts: [{ address: '0x1234567890000000000000000000000000000000' }],
              connected: true,
              chains: [{ id: '1' }],
            },
          ],
        }),
      },
    } as unknown as OnboardAPI)

    // Wallet
    jest.spyOn(wallet, 'useSigner').mockReturnValue({
      chainId: '1',
      address: '0x1234567890000000000000000000000000000000',
      provider: MockEip1193Provider,
    } as unknown as NestedWallet)

    jest.spyOn(useChains, 'useCurrentChain').mockReturnValue(chainInfo)
  })

  describe('useValidateNonce', () => {
    it('should return true if nonce is correct', () => {
      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: zeroPadValue('0x0000', 20),
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const { result } = renderHook(() => useValidateNonce(createSafeTx()))

      expect(result.current).toBe(true)
    })

    it('should return false if nonce is incorrect', () => {
      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 90,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: zeroPadValue('0x0000', 20),
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const { result } = renderHook(() => useValidateNonce(createSafeTx()))

      expect(result.current).toBe(false)
    })
  })

  describe('useIsExecutionLoop', () => {
    it('should return true when a safe is executing its own transaction', () => {
      const address = zeroPadValue('0x0789', 20)

      jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safeAddress: address,
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: address },
          owners: [{ value: address }],
          nonce: 100,
          chainId: '1',
        },
        safeLoaded: true,
        safeLoading: false,
        safeError: undefined,
      })

      jest.spyOn(wallet, 'default').mockReturnValue({
        chainId: '1',
        label: 'MetaMask',
        address,
      } as ConnectedWallet)

      const { result } = renderHook(() => useIsExecutionLoop())

      expect(result.current).toBe(true)
    })

    it('should return false when a safe is not executing its own transaction', () => {
      jest.spyOn(wallet, 'default').mockReturnValue({
        chainId: '1',
        label: 'MetaMask',
        address: zeroPadValue('0x0456', 20),
      } as ConnectedWallet)

      const { result } = renderHook(() => useIsExecutionLoop())

      expect(result.current).toBe(false)
    })
  })

  describe('useImmediatelyExecutable', () => {
    it('should return true for newly created transactions with threshold 1 and no pending transactions', () => {
      jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safeAddress: zeroPadValue('0x0000', 20),
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          owners: [{ value: zeroPadValue('0x0123', 20) }],
          threshold: 1,
          nonce: 100,
        },
        safeLoaded: true,
        safeLoading: false,
        safeError: undefined,
      })

      jest.spyOn(pending, 'useHasPendingTxs').mockReturnValue(false)

      const { result } = renderHook(() => useImmediatelyExecutable())

      expect(result.current).toBe(true)
    })

    it('should return false for newly created transactions with threshold > 1', () => {
      jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safeAddress: zeroPadValue('0x0000', 20),
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          owners: [{ value: zeroPadValue('0x0123', 20) }],
          threshold: 2,
          nonce: 100,
          chainId: '1',
        },
        safeLoaded: true,
        safeLoading: false,
        safeError: undefined,
      })

      jest.spyOn(pending, 'useHasPendingTxs').mockReturnValue(false)

      const { result } = renderHook(() => useImmediatelyExecutable())

      expect(result.current).toBe(false)
    })

    it('should return false for safes with pending transactions', () => {
      jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safeAddress: zeroPadValue('0x0000', 20),
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          owners: [{ value: zeroPadValue('0x0123', 20) }],
          threshold: 1,
          nonce: 100,
          chainId: '1',
        },
        safeLoaded: true,
        safeLoading: false,
        safeError: undefined,
      })

      jest.spyOn(pending, 'useHasPendingTxs').mockReturnValue(true)

      const { result } = renderHook(() => useImmediatelyExecutable())

      expect(result.current).toBe(false)
    })
  })

  describe('useTxActions', () => {
    beforeEach(() => {
      jest.spyOn(useChains, 'useHasFeature').mockImplementation((f) => f === FEATURES.EIP1271_CONTRACT_OWNER_SIGNING)
    })

    it('should return sign and execute actions', () => {
      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const { result } = renderHook(() => useTxActions())

      expect(result.current.signTx).toBeDefined()
      expect(result.current.executeTx).toBeDefined()
    })

    it('should sign a tx with or without an id', async () => {
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(false))

      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const confirmSpy = jest
        .spyOn(txSender, 'dispatchTxConfirmation')
        .mockImplementation((() =>
          Promise.resolve({ txId: '456' })) as unknown as typeof txSender.dispatchTxConfirmation)

      const signedTx = createSafeTx()
      const signSpy = jest.spyOn(txSender, 'dispatchTxSigning').mockImplementation(() => Promise.resolve(signedTx))

      const onchainSignSpy = jest
        .spyOn(txSender, 'dispatchOnChainSigning')
        .mockImplementation((_safeTx, txId) => Promise.resolve(txId ?? 'derived_id'))

      const { result } = renderHook(() => useTxActions())
      const { signTx } = result.current

      // First signature: the tx is not yet known to CGW, so it is proposed
      const id = await signTx(createSafeTx())
      expect(signSpy).toHaveBeenCalled()
      expect(onchainSignSpy).not.toHaveBeenCalled()
      expect(proposeSpy).toHaveBeenCalledTimes(1)
      expect(confirmSpy).not.toHaveBeenCalled()
      expect(id.txId).toBe('123')

      // Subsequent signature: the tx already has an id, so only the signature is added
      const id2 = await signTx(createSafeTx(), '456')
      expect(signSpy).toHaveBeenCalledTimes(2)
      expect(proposeSpy).toHaveBeenCalledTimes(1)
      expect(confirmSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          txId: '456',
          safeTx: signedTx,
          sender: '0x1234567890000000000000000000000000000000',
          chainId: '1',
        }),
      )
      expect(id2.txId).toBe('456')
    })

    it('should sign a tx on-chain when a smart contract wallet cannot sign it off-chain', async () => {
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(true))
      jest.spyOn(txSender, 'dispatchContractTxSigning').mockResolvedValue(undefined)

      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const signSpy = jest
        .spyOn(txSender, 'dispatchOnChainSigning')
        .mockImplementation((_safeTx, txId) => Promise.resolve(txId ?? 'derived_id'))

      const { result } = renderHook(() => useTxActions())
      const { signTx } = result.current

      const id = await signTx(createSafeTx(), '456')
      expect(signSpy).toHaveBeenCalled()
      expect(id.txId).toBe('456')
    })

    describe('with a smart contract wallet that signs off-chain', () => {
      const SMART_ACCOUNT = zeroPadValue('0x0456', 20)

      const connectSigner = (signer: SignerWallet) => {
        jest.spyOn(walletHooks, 'isSmartContractWallet').mockResolvedValue(true)
        jest.spyOn(wallet, 'useSigner').mockReturnValue(signer)
        jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
          safe: {
            ...extendedSafeInfo,
            version: '1.4.1',
            address: { value: zeroPadValue('0x0000', 20) },
            nonce: 100,
            threshold: 2,
            owners: [{ value: zeroPadValue('0x0123', 20) }, { value: SMART_ACCOUNT }],
            chainId: '1',
          },
          safeAddress: '0x123',
          safeError: undefined,
          safeLoading: false,
          safeLoaded: true,
        }))
      }

      const smartAccount = { chainId: '1', address: SMART_ACCOUNT, provider: MockEip1193Provider } as SignerWallet

      it("proposes a new tx with the wallet's contract signature and signs nothing on-chain", async () => {
        connectSigner(smartAccount)
        const signedTx = createSafeTx()
        const contractSignSpy = jest.spyOn(txSender, 'dispatchContractTxSigning').mockResolvedValue(signedTx)
        const proposeSpy = jest
          .spyOn(txSender, 'dispatchTxProposal')
          .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
        const onChainSpy = jest.spyOn(txSender, 'dispatchOnChainSigning')

        const { result } = renderHook(() => useTxActions())
        const id = await result.current.signTx(createSafeTx())

        expect(contractSignSpy).toHaveBeenCalledWith(
          expect.anything(),
          MockEip1193Provider,
          SMART_ACCOUNT,
          undefined,
          undefined,
        )
        expect(proposeSpy).toHaveBeenCalledTimes(1)
        expect(proposeSpy).toHaveBeenCalledWith(expect.objectContaining({ sender: SMART_ACCOUNT, safeTx: signedTx }))
        expect(onChainSpy).not.toHaveBeenCalled()
        expect(id).toEqual({ txId: '123', isNestedSigning: false })
      })

      it("confirms a queued tx with the wallet's contract signature and signs nothing on-chain", async () => {
        connectSigner(smartAccount)
        const signedTx = createSafeTx()
        jest.spyOn(txSender, 'dispatchContractTxSigning').mockResolvedValue(signedTx)
        const proposeSpy = jest.spyOn(txSender, 'dispatchTxProposal')
        const confirmSpy = jest
          .spyOn(txSender, 'dispatchTxConfirmation')
          .mockImplementation((() =>
            Promise.resolve({ txId: '456' })) as unknown as typeof txSender.dispatchTxConfirmation)
        const onChainSpy = jest.spyOn(txSender, 'dispatchOnChainSigning')

        const { result } = renderHook(() => useTxActions())
        const id = await result.current.signTx(createSafeTx(), '456')

        expect(confirmSpy).toHaveBeenCalledWith(
          expect.objectContaining({ txId: '456', sender: SMART_ACCOUNT, safeTx: signedTx }),
        )
        expect(proposeSpy).not.toHaveBeenCalled()
        expect(onChainSpy).not.toHaveBeenCalled()
        expect(id).toEqual({ txId: '456', isNestedSigning: false })
      })

      it('propagates wallet rejection without prompting for an on-chain approval', async () => {
        connectSigner(smartAccount)
        const rejected = { code: 4001, message: 'User rejected the request.' }
        jest.spyOn(txSender, 'dispatchContractTxSigning').mockRejectedValue(rejected)
        const onChainSpy = jest.spyOn(txSender, 'dispatchOnChainSigning')
        const { result } = renderHook(() => useTxActions())

        await expect(result.current.signTx(createSafeTx(), '456')).rejects.toBe(rejected)

        expect(onChainSpy).not.toHaveBeenCalled()
      })

      it.each([false, undefined])('signs only on-chain when the feature flag is %s', async (enabled) => {
        connectSigner(smartAccount)
        jest.spyOn(useChains, 'useHasFeature').mockReturnValue(enabled)
        const contractSignSpy = jest.spyOn(txSender, 'dispatchContractTxSigning')
        const onChainSpy = jest.spyOn(txSender, 'dispatchOnChainSigning').mockResolvedValue('456')
        const { result } = renderHook(() => useTxActions())

        await result.current.signTx(createSafeTx(), '456')

        expect(contractSignSpy).not.toHaveBeenCalled()
        expect(onChainSpy).toHaveBeenCalledTimes(1)
      })

      it('does not ask a Safe connected over WalletConnect for a contract signature', async () => {
        connectSigner({ ...smartAccount, isConnectedSafe: true, threshold: 2 })
        const contractSignSpy = jest.spyOn(txSender, 'dispatchContractTxSigning')
        jest
          .spyOn(txSender, 'dispatchOnChainSigning')
          .mockImplementation((_safeTx, txId) => Promise.resolve(txId ?? 'derived_id'))

        const { result } = renderHook(() => useTxActions())
        await result.current.signTx(createSafeTx(), '456')

        expect(contractSignSpy).not.toHaveBeenCalled()
      })
    })

    it('signs a proposer tx and proposes it with the proposer as sender and the Workspace note', async () => {
      const workspaceNote = workspaceNoteProposalBuilder().build()
      mockGetWorkspaceNote.mockReturnValue(workspaceNote)
      const proposerWallet = {
        label: 'MetaMask',
        chainId: '1',
        address: zeroPadValue('0x0789', 20),
        provider: MockEip1193Provider,
      } as ConnectedWallet
      jest.spyOn(wallet, 'default').mockReturnValue(proposerWallet)

      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const signedTx = createSafeTx()
      const signSpy = jest.spyOn(txSender, 'dispatchProposerTxSigning').mockResolvedValue(signedTx)
      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)

      const { result } = renderHook(() => useTxActions())
      const safeTx = createSafeTx()

      const txId = await result.current.signProposerTx(safeTx, 'origin')

      expect(signSpy).toHaveBeenCalledWith(safeTx, proposerWallet, undefined)
      expect(proposeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          chainId: '1',
          safeAddress: zeroPadValue('0x0000', 20),
          sender: proposerWallet.address,
          safeTx: signedTx,
          origin: 'origin',
          workspaceNote,
        }),
      )
      expect(txId).toBe('123')
    })

    it('should propose before signing on-chain when a non-Safe smart account that cannot sign off-chain is the first signer', async () => {
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(true))
      jest.spyOn(txSender, 'dispatchContractTxSigning').mockResolvedValue(undefined)

      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const signSpy = jest
        .spyOn(txSender, 'dispatchOnChainSigning')
        .mockImplementation((_safeTx, txId) => Promise.resolve(txId ?? 'derived_id'))

      const { result } = renderHook(() => useTxActions())
      const { signTx } = result.current

      const id = await signTx(createSafeTx())
      expect(proposeSpy).toHaveBeenCalled()
      expect(signSpy).toHaveBeenCalledWith(
        expect.anything(),
        '123',
        expect.anything(),
        '1',
        expect.anything(),
        expect.anything(),
        false,
        true,
        '1.3.0',
        undefined,
        undefined,
        undefined,
      )
      expect(id).toEqual({ txId: '123', isNestedSigning: false })
    })

    it('should NOT propose to CGW for a Safe signer (only the parent proposes)', async () => {
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(true))
      jest.spyOn(wallet, 'useSigner').mockReturnValue({
        chainId: '1',
        address: '0x1234567890000000000000000000000000000000',
        provider: MockEip1193Provider,
        isSafe: true,
        threshold: 2,
      } as unknown as NestedWallet)

      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const signSpy = jest
        .spyOn(txSender, 'dispatchOnChainSigning')
        .mockImplementation((_safeTx, txId) => Promise.resolve(txId ?? 'derived_id'))

      const { result } = renderHook(() => useTxActions())
      const { signTx } = result.current

      const id = await signTx(createSafeTx())
      expect(proposeSpy).not.toHaveBeenCalled()
      expect(signSpy).toHaveBeenCalledWith(
        expect.anything(),
        undefined,
        expect.anything(),
        '1',
        expect.anything(),
        expect.anything(),
        true,
        false,
        '1.3.0',
        undefined,
        undefined,
        undefined,
      )
      expect(id).toEqual({ txId: 'derived_id', isNestedSigning: true })
    })

    it('should propose the parent tx with the nested child tx carried by the flow', async () => {
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(false))

      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      jest.spyOn(txSender, 'dispatchTxSigning').mockImplementation(() => Promise.resolve(createSafeTx()))

      const nestedChildTx: NestedTxEnvelope = {
        chainId: '1',
        safe: zeroPadValue('0x0def', 20),
        nonce: 7,
        to: zeroPadValue('0x0456', 20),
        value: '1',
        data: '0xabcdef',
        operation: 0,
        safeTxGas: '0',
        baseGas: '0',
        gasPrice: '0',
        gasToken: zeroPadValue('0x00', 20),
        refundReceiver: zeroPadValue('0x00', 20),
      }

      const ref: { current?: ReturnType<typeof useTxActions> } = {}
      const Harness = () => {
        ref.current = useTxActions()
        return null
      }
      const flowContext: TxFlowContextType = { ...initialContext, data: { nestedChildTx } }
      render(createElement(TxFlowContext.Provider, { value: flowContext }, createElement(Harness)))

      await ref.current!.signTx(createSafeTx())

      expect(proposeSpy).toHaveBeenCalledWith(expect.objectContaining({ nestedTransaction: nestedChildTx }))
    })

    it('should propose with the attribution the flow declared', async () => {
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(false))
      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))
      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      jest.spyOn(txSender, 'dispatchTxSigning').mockImplementation(() => Promise.resolve(createSafeTx()))
      const declared = declaredAttributionBuilder().build()
      const ref: { current?: ReturnType<typeof useTxActions> } = {}
      const Harness = () => {
        ref.current = useTxActions()
        return null
      }
      const flowContext: TxFlowContextType = { ...initialContext, declared }
      render(createElement(TxFlowContext.Provider, { value: flowContext }, createElement(Harness)))

      await ref.current!.signTx(createSafeTx())

      expect(proposeSpy).toHaveBeenCalledWith(expect.objectContaining({ declared }))
    })

    const mockEnvelopelessSafe = (version: string) =>
      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version,
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

    it("should sign the child hash with the EOA when the nested signer's child Safe does not support the envelope", async () => {
      const connectedWallet = {
        label: 'MetaMask',
        chainId: '1',
        address: '0x1234567890000000000000000000000000000000',
        provider: MockEip1193Provider,
      } as ConnectedWallet
      jest.spyOn(wallet, 'default').mockReturnValue(connectedWallet)
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(true))
      jest.spyOn(wallet, 'useSigner').mockReturnValue({
        chainId: '1',
        address: zeroPadValue('0x0456', 20),
        provider: MockEip1193Provider,
        isSafe: true,
        threshold: 2,
      } as unknown as NestedWallet)

      mockEnvelopelessSafe('1.1.1')

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const signSpy = jest.spyOn(txSender, 'dispatchOnChainSigning')
      const nestedSpy = jest.spyOn(txSender, 'dispatchNestedTxCreation').mockResolvedValue('nested-id')
      const declared = declaredAttributionBuilder().build()
      const ref: { current?: ReturnType<typeof useTxActions> } = {}
      const Harness = () => {
        ref.current = useTxActions()
        return null
      }
      const flowContext: TxFlowContextType = { ...initialContext, declared }
      render(createElement(TxFlowContext.Provider, { value: flowContext }, createElement(Harness)))
      const safeTx = createSafeTx()

      const id = await ref.current!.signTx(safeTx, undefined, 'origin')

      // Without an envelope the child tx is proposed here, and the queue rejects unsigned proposals
      expect(id).toEqual({ txId: 'nested-id', isNestedSigning: true })
      expect(nestedSpy).toHaveBeenCalledWith({
        safeTx,
        wallet: connectedWallet,
        parentSafeAddress: zeroPadValue('0x0456', 20),
        parentProvider: MockEip1193Provider,
        chainId: '1',
        safeAddress: zeroPadValue('0x0000', 20),
        executed: false,
        origin: 'origin',
        scope: undefined,
        nestedTransaction: undefined,
        declared,
      })
      expect(proposeSpy).not.toHaveBeenCalled()
      expect(signSpy).not.toHaveBeenCalled()
    })

    it("should hand the child flow's Workspace note to the nested creation of a Safe too old for an envelope", async () => {
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(true))
      jest.spyOn(wallet, 'useSigner').mockReturnValue({
        chainId: '1',
        address: zeroPadValue('0x0456', 20),
        provider: MockEip1193Provider,
        isSafe: true,
        threshold: 2,
      } as unknown as NestedWallet)
      mockEnvelopelessSafe('1.1.1')
      const workspaceNote = workspaceNoteProposalBuilder().build()
      mockGetWorkspaceNote.mockReturnValue(workspaceNote)
      const nestedSpy = jest.spyOn(txSender, 'dispatchNestedTxCreation').mockResolvedValue('nested-id')
      const ref: { current?: ReturnType<typeof useTxActions> } = {}
      const Harness = () => {
        ref.current = useTxActions()
        return null
      }
      render(createElement(Harness))

      await ref.current!.signTx(createSafeTx())

      expect(nestedSpy).toHaveBeenCalledWith(expect.objectContaining({ workspaceNote }))
    })

    it('should propose unsigned for a WalletConnect-connected Safe, which has no EOA to sign the child hash', async () => {
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(true))
      jest.spyOn(wallet, 'useSigner').mockReturnValue({
        chainId: '1',
        address: zeroPadValue('0x0456', 20),
        provider: MockEip1193Provider,
        isConnectedSafe: true,
      } as unknown as SignerWallet)

      mockEnvelopelessSafe('1.1.1')

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const signSpy = jest
        .spyOn(txSender, 'dispatchOnChainSigning')
        .mockImplementation((_safeTx, txId) => Promise.resolve(txId ?? 'derived_id'))
      const nestedSpy = jest.spyOn(txSender, 'dispatchNestedTxCreation')

      const { result } = renderHook(() => useTxActions())

      const id = await result.current.signTx(createSafeTx())

      expect(nestedSpy).not.toHaveBeenCalled()
      expect(proposeSpy).toHaveBeenCalled()
      expect(signSpy).toHaveBeenCalledWith(
        expect.anything(),
        '123',
        expect.anything(),
        '1',
        expect.anything(),
        expect.anything(),
        true,
        false,
        '1.1.1',
        undefined,
        undefined,
        undefined,
      )
      expect(id).toEqual({ txId: '123', isNestedSigning: true })
    })

    it.each([
      ['executes immediately', 1, true],
      ['only queues the approveHash', 2, false],
    ])(
      'should mark the tx as executed=%s when a WalletConnect-connected Safe at threshold %i signs',
      async (_label, threshold, executed) => {
        jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(true))
        jest.spyOn(wallet, 'useSigner').mockReturnValue({
          chainId: '1',
          address: zeroPadValue('0x0456', 20),
          provider: MockEip1193Provider,
          isConnectedSafe: true,
          threshold,
        } as unknown as SignerWallet)

        mockEnvelopelessSafe('1.1.1')

        jest
          .spyOn(txSender, 'dispatchTxProposal')
          .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
        const signSpy = jest
          .spyOn(txSender, 'dispatchOnChainSigning')
          .mockImplementation((_safeTx, txId) => Promise.resolve(txId ?? 'derived_id'))

        const { result } = renderHook(() => useTxActions())

        await result.current.signTx(createSafeTx())

        expect(signSpy).toHaveBeenCalledWith(
          expect.anything(),
          '123',
          expect.anything(),
          '1',
          expect.anything(),
          expect.anything(),
          true,
          executed,
          '1.1.1',
          undefined,
          undefined,
          undefined,
        )
      },
    )

    it('should confirm an existing tx on-chain without re-proposing when the nested signer adds a signature', async () => {
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(true))
      jest.spyOn(wallet, 'useSigner').mockReturnValue({
        chainId: '1',
        address: zeroPadValue('0x0456', 20),
        provider: MockEip1193Provider,
        isSafe: true,
        threshold: 2,
      } as unknown as NestedWallet)

      mockEnvelopelessSafe('1.1.1')

      const proposeSpy = jest.spyOn(txSender, 'dispatchTxProposal')
      const signSpy = jest
        .spyOn(txSender, 'dispatchOnChainSigning')
        .mockImplementation((_safeTx, txId) => Promise.resolve(txId ?? 'derived_id'))
      const nestedSpy = jest.spyOn(txSender, 'dispatchNestedTxCreation')

      const { result } = renderHook(() => useTxActions())

      const id = await result.current.signTx(createSafeTx(), '456')

      expect(id).toEqual({ txId: '456', isNestedSigning: true })
      expect(nestedSpy).not.toHaveBeenCalled()
      expect(proposeSpy).not.toHaveBeenCalled()
      expect(signSpy).toHaveBeenCalledWith(
        expect.anything(),
        '456',
        expect.anything(),
        '1',
        expect.anything(),
        expect.anything(),
        true,
        false,
        '1.1.1',
        undefined,
        undefined,
        undefined,
      )
    })

    describe('parent Safe attribution from the child flow', () => {
      const declared = declaredAttributionBuilder().build()

      const parentSafeSigner = {
        chainId: '1',
        address: zeroPadValue('0x0456', 20),
        provider: MockEip1193Provider,
        isSafe: true,
        threshold: 2,
      } as unknown as NestedWallet

      const renderWithDeclared = (signer: SignerWallet = parentSafeSigner) => {
        jest.spyOn(wallet, 'useSigner').mockReturnValue(signer)
        mockEnvelopelessSafe('1.3.0')

        const ref: { current?: ReturnType<typeof useTxActions> } = {}
        const Harness = () => {
          ref.current = useTxActions()
          return null
        }
        const flowContext: TxFlowContextType = { ...initialContext, declared }
        render(createElement(TxFlowContext.Provider, { value: flowContext }, createElement(Harness)))
        return ref.current!
      }

      const mockOnChainSigning = () =>
        jest
          .spyOn(txSender, 'dispatchOnChainSigning')
          .mockImplementation((_safeTx, txId) => Promise.resolve(txId ?? 'derived_id'))

      const mockExecution = () =>
        jest
          .spyOn(txSender, 'dispatchTxExecution')
          .mockImplementation((_chainId, _safeTx, _txOptions, txId) => Promise.resolve(txId ?? 'derived_id'))

      const SIGNER_ADDRESS = zeroPadValue('0x0456', 20)
      const SAFE_ADDRESS = zeroPadValue('0x0000', 20)

      it('should pass it when the parent Safe signs a new tx', async () => {
        const signSpy = mockOnChainSigning()

        await renderWithDeclared().signTx(createSafeTx())

        expect(signSpy).toHaveBeenCalledWith(
          expect.anything(),
          undefined,
          MockEip1193Provider,
          '1',
          SIGNER_ADDRESS,
          SAFE_ADDRESS,
          true,
          expect.any(Boolean),
          '1.3.0',
          undefined,
          declared,
          undefined,
        )
      })

      it('should pass it when the parent Safe signs a tx already in the queue', async () => {
        const signSpy = mockOnChainSigning()

        await renderWithDeclared().signTx(createSafeTx(), '456')

        expect(signSpy).toHaveBeenCalledWith(
          expect.anything(),
          '456',
          MockEip1193Provider,
          '1',
          SIGNER_ADDRESS,
          SAFE_ADDRESS,
          true,
          expect.any(Boolean),
          '1.3.0',
          undefined,
          declared,
          undefined,
        )
      })

      it('should not pass it when a smart contract wallet that is not a Safe signs on-chain', async () => {
        const smartAccountSigner = { chainId: '1', address: zeroPadValue('0x0456', 20), provider: MockEip1193Provider }
        jest.spyOn(walletHooks, 'isSmartContractWallet').mockResolvedValue(true)
        jest.spyOn(txSender, 'dispatchContractTxSigning').mockResolvedValue(undefined)
        jest
          .spyOn(txSender, 'dispatchTxProposal')
          .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
        const signSpy = mockOnChainSigning()

        await renderWithDeclared(smartAccountSigner as SignerWallet).signTx(createSafeTx())

        expect(signSpy).toHaveBeenCalledWith(
          expect.anything(),
          '123',
          MockEip1193Provider,
          '1',
          SIGNER_ADDRESS,
          SAFE_ADDRESS,
          false,
          expect.any(Boolean),
          '1.3.0',
          undefined,
          undefined,
          undefined,
        )
      })

      const walletConnectSafe = {
        chainId: '1',
        address: zeroPadValue('0x0456', 20),
        provider: MockEip1193Provider,
        isConnectedSafe: true,
        threshold: 2,
      } as unknown as SignerWallet

      it('should not pass it when a Safe connected over WalletConnect signs', async () => {
        const signSpy = mockOnChainSigning()

        await renderWithDeclared(walletConnectSafe).signTx(createSafeTx())

        expect(signSpy).toHaveBeenCalledWith(
          expect.anything(),
          undefined,
          MockEip1193Provider,
          '1',
          SIGNER_ADDRESS,
          SAFE_ADDRESS,
          true,
          expect.any(Boolean),
          '1.3.0',
          undefined,
          undefined,
          undefined,
        )
      })

      it('should not pass it when a Safe connected over WalletConnect executes', async () => {
        const executeSpy = mockExecution()

        await renderWithDeclared(walletConnectSafe).executeTx({ gasPrice: 1 }, createSafeTx())

        expect(executeSpy).toHaveBeenCalledWith(
          '1',
          expect.anything(),
          { gasPrice: 1 },
          undefined,
          MockEip1193Provider,
          SIGNER_ADDRESS,
          SAFE_ADDRESS,
          true,
          expect.any(Boolean),
          true,
          '1.3.0',
          undefined,
          undefined,
          undefined,
        )
      })

      it('should pass it when the parent Safe executes a new tx', async () => {
        const executeSpy = mockExecution()

        await renderWithDeclared().executeTx({ gasPrice: 1 }, createSafeTx())

        expect(executeSpy).toHaveBeenCalledWith(
          '1',
          expect.anything(),
          { gasPrice: 1 },
          undefined,
          MockEip1193Provider,
          SIGNER_ADDRESS,
          SAFE_ADDRESS,
          true,
          expect.any(Boolean),
          true,
          '1.3.0',
          undefined,
          declared,
          undefined,
        )
      })

      it('should pass it when the parent Safe executes a tx already in the queue', async () => {
        const executeSpy = mockExecution()

        await renderWithDeclared().executeTx({ gasPrice: 1 }, createSafeTx(), '456')

        expect(executeSpy).toHaveBeenCalledWith(
          '1',
          expect.anything(),
          { gasPrice: 1 },
          '456',
          MockEip1193Provider,
          SIGNER_ADDRESS,
          SAFE_ADDRESS,
          true,
          expect.any(Boolean),
          true,
          '1.3.0',
          undefined,
          declared,
          undefined,
        )
      })

      it('should not pass it when an EOA executes', async () => {
        const eoaSigner = { chainId: '1', address: zeroPadValue('0x0456', 20), provider: MockEip1193Provider }
        jest.spyOn(walletHooks, 'isSmartContractWallet').mockResolvedValue(false)
        jest
          .spyOn(txSender, 'dispatchTxProposal')
          .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
        const executeSpy = mockExecution()

        await renderWithDeclared(eoaSigner as SignerWallet).executeTx({ gasPrice: 1 }, createSafeTx())

        expect(executeSpy).toHaveBeenCalledWith(
          '1',
          expect.anything(),
          { gasPrice: 1 },
          '123',
          MockEip1193Provider,
          SIGNER_ADDRESS,
          SAFE_ADDRESS,
          false,
          expect.any(Boolean),
          false,
          '1.3.0',
          undefined,
          undefined,
          undefined,
        )
      })

      describe("the child flow's Workspace note, sent with the nestedTransaction envelope", () => {
        const workspaceNote = workspaceNoteProposalBuilder().build()

        beforeEach(() => {
          mockGetWorkspaceNote.mockReturnValue(workspaceNote)
        })

        it('goes along when the parent Safe signs a new tx', async () => {
          const signSpy = mockOnChainSigning()

          await renderWithDeclared().signTx(createSafeTx())

          expect(signSpy.mock.lastCall?.[11]).toEqual(workspaceNote)
        })

        it('stays out when the parent Safe signs a tx already in the queue', async () => {
          const signSpy = mockOnChainSigning()

          await renderWithDeclared().signTx(createSafeTx(), '456')

          expect(signSpy.mock.lastCall?.[11]).toBeUndefined()
        })

        it('goes along when the parent Safe executes a new tx', async () => {
          const executeSpy = mockExecution()

          await renderWithDeclared().executeTx({ gasPrice: 1 }, createSafeTx())

          expect(executeSpy.mock.lastCall?.[13]).toEqual(workspaceNote)
        })

        it('stays out when the parent Safe executes a tx already in the queue', async () => {
          const executeSpy = mockExecution()

          await renderWithDeclared().executeTx({ gasPrice: 1 }, createSafeTx(), '456')

          expect(executeSpy.mock.lastCall?.[13]).toBeUndefined()
        })

        it('is proposed with the tx, not sent with the execution, when an EOA executes', async () => {
          const eoaSigner = { chainId: '1', address: zeroPadValue('0x0456', 20), provider: MockEip1193Provider }
          jest.spyOn(walletHooks, 'isSmartContractWallet').mockResolvedValue(false)
          const proposeSpy = jest
            .spyOn(txSender, 'dispatchTxProposal')
            .mockImplementation((() =>
              Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
          const executeSpy = mockExecution()

          await renderWithDeclared(eoaSigner as SignerWallet).executeTx({ gasPrice: 1 }, createSafeTx())

          expect(proposeSpy).toHaveBeenCalledWith(expect.objectContaining({ workspaceNote }))
          expect(executeSpy.mock.lastCall?.[13]).toBeUndefined()
        })
      })
    })

    it('should execute a tx without a txId (immediate execution)', async () => {
      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const executeSpy = jest
        .spyOn(txSender, 'dispatchTxExecution')
        .mockImplementation((_chainId, _safeTx, _txOptions, txId) => Promise.resolve(txId ?? 'derived_id'))

      const { result } = renderHook(() => useTxActions())
      const { executeTx } = result.current

      const id = await executeTx({ gasPrice: 1 }, createSafeTx())
      expect(proposeSpy).toHaveBeenCalled()
      expect(executeSpy).toHaveBeenCalled()
      expect(id.txId).toEqual('123')
    })

    it('should NOT propose to CGW when a Safe executor executes without a txId', async () => {
      jest.spyOn(wallet, 'useSigner').mockReturnValue({
        chainId: '1',
        address: '0x1234567890000000000000000000000000000000',
        provider: MockEip1193Provider,
        isSafe: true,
        threshold: 2,
      } as unknown as NestedWallet)

      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const executeSpy = jest
        .spyOn(txSender, 'dispatchTxExecution')
        .mockImplementation((_chainId, _safeTx, _txOptions, txId) => Promise.resolve(txId ?? 'derived_id'))

      const { result } = renderHook(() => useTxActions())
      const { executeTx } = result.current

      const id = await executeTx({ gasPrice: 1 }, createSafeTx())
      expect(proposeSpy).not.toHaveBeenCalled()
      expect(executeSpy).toHaveBeenCalledWith(
        '1',
        expect.anything(),
        { gasPrice: 1 },
        undefined,
        expect.anything(),
        expect.anything(),
        expect.anything(),
        true,
        false,
        true,
        '1.3.0',
        undefined,
        undefined,
        undefined,
      )
      expect(id).toEqual({ txId: 'derived_id', isExecuted: false })
    })

    it('should not treat the in-app nested signer at threshold 1 as executing immediately', async () => {
      jest.spyOn(wallet, 'useSigner').mockReturnValue({
        chainId: '1',
        address: '0x1234567890000000000000000000000000000000',
        provider: MockEip1193Provider,
        isSafe: true,
        threshold: 1,
      } as unknown as NestedWallet)

      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const executeSpy = jest
        .spyOn(txSender, 'dispatchTxExecution')
        .mockImplementation((_chainId, _safeTx, _txOptions, txId) => Promise.resolve(txId ?? 'derived_id'))

      const { result } = renderHook(() => useTxActions())

      const id = await result.current.executeTx({ gasPrice: 1 }, createSafeTx())

      expect(executeSpy).toHaveBeenCalledWith(
        '1',
        expect.anything(),
        { gasPrice: 1 },
        undefined,
        expect.anything(),
        expect.anything(),
        expect.anything(),
        true,
        false,
        true,
        '1.3.0',
        undefined,
        undefined,
        undefined,
      )
      expect(id).toEqual({ txId: 'derived_id', isExecuted: false })
    })

    it('should treat a WalletConnect-connected Safe at threshold 1 as executing immediately', async () => {
      jest.spyOn(wallet, 'useSigner').mockReturnValue({
        chainId: '1',
        address: '0x1234567890000000000000000000000000000000',
        provider: MockEip1193Provider,
        isConnectedSafe: true,
        threshold: 1,
      } as unknown as SignerWallet)

      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const executeSpy = jest
        .spyOn(txSender, 'dispatchTxExecution')
        .mockImplementation((_chainId, _safeTx, _txOptions, txId) => Promise.resolve(txId ?? 'derived_id'))

      const { result } = renderHook(() => useTxActions())

      const id = await result.current.executeTx({ gasPrice: 1 }, createSafeTx())

      expect(executeSpy).toHaveBeenCalledWith(
        '1',
        expect.anything(),
        { gasPrice: 1 },
        undefined,
        expect.anything(),
        expect.anything(),
        expect.anything(),
        true,
        true,
        true,
        '1.3.0',
        undefined,
        undefined,
        undefined,
      )
      expect(id).toEqual({ txId: 'derived_id', isExecuted: true })
    })

    it('should execute a tx with an id (existing tx)', async () => {
      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const executeSpy = jest
        .spyOn(txSender, 'dispatchTxExecution')
        .mockImplementation((_chainId, _safeTx, _txOptions, txId) => Promise.resolve(txId ?? 'derived_id'))

      const { result } = renderHook(() => useTxActions())
      const { executeTx } = result.current

      const id = await executeTx({ gasPrice: 1 }, createSafeTx(), '455')
      expect(proposeSpy).not.toHaveBeenCalled()
      expect(executeSpy).toHaveBeenCalled()
      expect(id.txId).toEqual('455')
    })

    it('should block the broadcast when a GS026 pre-check fails', async () => {
      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const { runExecutionPreChecks } = jest.requireMock('@/services/tx/executionPreChecks')
      const { Gs026PreCheckError } = jest.requireActual('@/services/tx/executionPreChecks')
      runExecutionPreChecks.mockRejectedValueOnce(new Gs026PreCheckError('STALE_NONCE'))

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const executeSpy = jest
        .spyOn(txSender, 'dispatchTxExecution')
        .mockImplementation((() => Promise.resolve(createSafeTx())) as unknown as typeof txSender.dispatchTxExecution)

      const { result } = renderHook(() => useTxActions())
      const { executeTx } = result.current

      await expect(executeTx({ gasPrice: 1 }, createSafeTx(), '455')).rejects.toThrow(
        'Another transaction used this nonce. Refresh to get the current one.',
      )

      // Nothing was proposed or broadcast
      expect(proposeSpy).not.toHaveBeenCalled()
      expect(executeSpy).not.toHaveBeenCalled()
    })

    it('should throw an error if the tx is undefined', async () => {
      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const { result } = renderHook(() => useTxActions())
      const { signTx, executeTx } = result.current

      // Expect signTx to throw an error
      await expect(signTx()).rejects.toThrow('Transaction not provided')
      await expect(executeTx({ gasPrice: 1 })).rejects.toThrow('Transaction not provided')
    })

    it('should relay a tx execution', async () => {
      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          ...extendedSafeInfoBuilder().build(),
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 1,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const relaySpy = jest.spyOn(txSender, 'dispatchTxRelay').mockImplementation(() => Promise.resolve(undefined))

      const { result } = renderHook(() => useTxActions())
      const { executeTx } = result.current

      const tx = createSafeTx()
      tx.addSignature({
        signer: '0x123',
        data: '0x0001',
        staticPart: () => '',
        dynamicPart: () => '',
        isContractSignature: false,
      })

      const id = await executeTx({ gasPrice: 1 }, tx, '123', 'origin.com', true)
      expect(proposeSpy).not.toHaveBeenCalled()
      expect(relaySpy).toHaveBeenCalled()
      expect(id.txId).toEqual('123')
    })

    it('should sign a not fully signed tx when relaying', async () => {
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(false))

      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          ...extendedSafeInfoBuilder().build(),
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const tx = createSafeTx()
      tx.addSignature({
        signer: '0x123',
        data: '0x0001',
        staticPart: () => '',
        dynamicPart: () => '',
        isContractSignature: false,
      })

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const confirmSpy = jest
        .spyOn(txSender, 'dispatchTxConfirmation')
        .mockImplementation((() =>
          Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxConfirmation)
      const signedTx = createSafeTx()
      signedTx.addSignature({
        signer: '0x12345',
        data: '0x0001',
        staticPart: () => '',
        dynamicPart: () => '',
        isContractSignature: false,
      })
      const signSpy = jest.spyOn(txSender, 'dispatchTxSigning').mockResolvedValue(signedTx)
      const relaySpy = jest.spyOn(txSender, 'dispatchTxRelay').mockImplementation(() => Promise.resolve(undefined))

      const { result } = renderHook(() => useTxActions())
      const { executeTx } = result.current

      const id = await executeTx({ gasPrice: 1 }, tx, '123', 'origin.com', true)
      expect(signSpy).toHaveBeenCalled()
      expect(proposeSpy).not.toHaveBeenCalled()
      expect(confirmSpy).toHaveBeenCalledWith(expect.objectContaining({ txId: '123', safeTx: signedTx }))
      expect(relaySpy.mock.calls[0][0]).toBe(signedTx)
      expect(id.txId).toEqual('123')
    })

    it('should throw when relaying an unsigned tx as a smart contract wallet', async () => {
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockResolvedValue(true)

      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          ...extendedSafeInfoBuilder().build(),
          version: '1.3.0',
          address: { value: zeroPadValue('0x0000', 20) },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: '0x123',
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))

      const tx = createSafeTx()
      tx.addSignature({
        signer: '0x123',
        data: '0x0001',
        staticPart: () => '',
        dynamicPart: () => '',
        isContractSignature: false,
      })

      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
      const signSpy = jest.spyOn(txSender, 'dispatchTxSigning').mockImplementation(() => {
        tx.addSignature({
          signer: '0x12345',
          data: '0x0001',
          staticPart: () => '',
          dynamicPart: () => '',
          isContractSignature: false,
        })
        return Promise.resolve(tx)
      })
      const relaySpy = jest.spyOn(txSender, 'dispatchTxRelay').mockImplementation(() => Promise.resolve(undefined))

      const { result } = renderHook(() => useTxActions())
      const { executeTx } = result.current

      await expect(executeTx({ gasPrice: 1 }, tx, '123', 'origin.com', true)).rejects.toThrow(
        'Cannot relay an unsigned transaction from a smart contract wallet',
      )

      expect(proposeSpy).not.toHaveBeenCalled()
      expect(signSpy).not.toHaveBeenCalled()
      expect(relaySpy).not.toHaveBeenCalled()
    })

    describe('wallet execution', () => {
      const setupThreshold1Safe = () => {
        jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
          safe: {
            ...extendedSafeInfo,
            version: '1.3.0',
            address: { value: zeroPadValue('0x0000', 20) },
            nonce: 100,
            threshold: 1,
            owners: [{ value: zeroPadValue('0x0123', 20) }],
            chainId: '1',
          },
          safeAddress: zeroPadValue('0x0000', 20),
          safeError: undefined,
          safeLoading: false,
          safeLoaded: true,
        }))
      }

      it('executes a fully signed tx with the estimated gas limit and without signing again', async () => {
        jest.spyOn(walletHooks, 'isSmartContractWallet').mockResolvedValue(false)
        setupThreshold1Safe()

        const tx = createSafeTx()
        tx.addSignature({
          signer: '0x1234567890000000000000000000000000000000',
          data: '0x0001',
          staticPart: () => '',
          dynamicPart: () => '',
          isContractSignature: false,
        })

        const signSpy = jest.spyOn(txSender, 'dispatchTxSigning')
        const executeSpy = jest
          .spyOn(txSender, 'dispatchTxExecution')
          .mockImplementation((() => Promise.resolve('0xhash')) as unknown as typeof txSender.dispatchTxExecution)

        const txOptions = { gasPrice: 1, gasLimit: faker.number.int({ min: 21_000 }) }

        const { result } = renderHook(() => useTxActions())
        await result.current.executeTx(txOptions, tx, '123')

        const [, executedTx, executedTxOptions] = executeSpy.mock.calls[0]
        expect(signSpy).not.toHaveBeenCalled()
        expect(executedTx).toBe(tx)
        expect(executedTxOptions).toEqual(txOptions)
      })

      it('leaves a missing signature to the implicit executor approval', async () => {
        jest.spyOn(walletHooks, 'isSmartContractWallet').mockResolvedValue(true)
        setupThreshold1Safe()

        const tx = createSafeTx()

        const signSpy = jest.spyOn(txSender, 'dispatchTxSigning')
        jest
          .spyOn(txSender, 'dispatchTxProposal')
          .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)
        const executeSpy = jest
          .spyOn(txSender, 'dispatchTxExecution')
          .mockImplementation((() => Promise.resolve('0xhash')) as unknown as typeof txSender.dispatchTxExecution)

        const { result } = renderHook(() => useTxActions())
        await result.current.executeTx({ gasPrice: 1 }, tx)

        const [, executedTx] = executeSpy.mock.calls[0]
        expect(signSpy).not.toHaveBeenCalled()
        expect(executedTx).toBe(tx)
      })
    })
  })

  describe('useAlreadySigned', () => {
    it('should return true if wallet already signed a tx', () => {
      // Wallet
      jest.spyOn(wallet, 'useSigner').mockReturnValue({
        chainId: '1',
        address: '0x1234567890000000000000000000000000000000',
        provider: MockEip1193Provider,
      } as SignerWallet)

      const tx = createSafeTx()
      tx.addSignature({
        signer: '0x1234567890000000000000000000000000000000',
        data: '0x0001',
        staticPart: () => '',
        dynamicPart: () => '',
        isContractSignature: false,
      })
      const { result } = renderHook(() => useAlreadySigned(tx))
      expect(result.current).toEqual(true)
    })

    it('should return false if wallet has not signed a tx yet', () => {
      // Wallet
      jest.spyOn(wallet, 'useSigner').mockReturnValue({
        chainId: '1',
        address: '0x1234567890000000000000000000000000000000',
        provider: MockEip1193Provider,
      } as SignerWallet)

      const tx = createSafeTx()
      tx.addSignature({
        signer: '0x00000000000000000000000000000000000000000',
        data: '0x0001',
        staticPart: () => '',
        dynamicPart: () => '',
        isContractSignature: false,
      })
      const { result } = renderHook(() => useAlreadySigned(tx))
      expect(result.current).toEqual(false)
    })
  })

  describe('useRecommendedNonce', () => {
    it('should return undefined without safe info', async () => {
      jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safe: { ...defaultSafeInfo, deployed: false },
        safeAddress: '',
        safeLoaded: true,
        safeLoading: false,
      })

      const { result } = renderHook(useRecommendedNonce)
      await waitFor(() => {
        expect(result.current).toBeUndefined()
      })
    })
    it('should return 0 for counterfactual Safes', async () => {
      const mockSafeInfo = safeInfoBuilder().build()
      jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safe: { ...mockSafeInfo, deployed: false },
        safeAddress: mockSafeInfo.address.value,
        safeLoaded: true,
        safeLoading: false,
      })

      const { result } = renderHook(useRecommendedNonce)
      await waitFor(() => {
        expect(result.current).toEqual(0)
      })
    })

    it('should update if queueTag changes', async () => {
      jest.spyOn(recommendedNonce, 'getNonces').mockResolvedValue({
        currentNonce: 1,
        recommendedNonce: 1,
      })
      const mockSafeInfo = safeInfoBuilder()
        .with({
          txQueuedTag: '1',
        })
        .build()
      jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safe: { ...mockSafeInfo, deployed: true },
        safeAddress: mockSafeInfo.address.value,
        safeLoaded: true,
        safeLoading: false,
      })

      const { result, rerender } = renderHook(useRecommendedNonce)
      await waitFor(() => {
        expect(result.current).toEqual(1)
      })

      jest.spyOn(recommendedNonce, 'getNonces').mockResolvedValue({
        currentNonce: 1,
        recommendedNonce: 2,
      })

      rerender()
      // The hook does not rerender as the queue tag did not change yet
      await waitFor(() => {
        expect(result.current).toEqual(1)
      })

      jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safe: { ...mockSafeInfo, deployed: true, txQueuedTag: '2' },
        safeAddress: mockSafeInfo.address.value,
        safeLoaded: true,
        safeLoading: false,
      })

      rerender()

      // Now the queue tag changed from 1 to 2 and the hook should reflect the new recommended Nonce
      await waitFor(() => {
        expect(result.current).toEqual(2)
      })
    })

    it('should update if historyTag changes', async () => {
      jest.spyOn(recommendedNonce, 'getNonces').mockResolvedValue({
        currentNonce: 1,
        recommendedNonce: 1,
      })
      const mockSafeInfo = safeInfoBuilder()
        .with({
          txHistoryTag: '1',
        })
        .build()
      jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safe: { ...mockSafeInfo, deployed: true },
        safeAddress: mockSafeInfo.address.value,
        safeLoaded: true,
        safeLoading: false,
      })

      const { result, rerender } = renderHook(useRecommendedNonce)
      await waitFor(() => {
        expect(result.current).toEqual(1)
      })

      jest.spyOn(recommendedNonce, 'getNonces').mockResolvedValue({
        currentNonce: 2,
        recommendedNonce: 2,
      })

      rerender()
      // The hook does not rerender as the history tag did not change yet
      await waitFor(() => {
        expect(result.current).toEqual(1)
      })

      jest.spyOn(useSafeInfoHook, 'default').mockReturnValue({
        safe: { ...mockSafeInfo, deployed: true, txHistoryTag: '2' },
        safeAddress: mockSafeInfo.address.value,
        safeLoaded: true,
        safeLoading: false,
      })

      rerender()

      // Now the history tag changed from 1 to 2 and the hook should reflect the new recommended Nonce
      await waitFor(() => {
        expect(result.current).toEqual(2)
      })
    })
  })

  describe('useTxActions — Pay from Safe fee-params merge', () => {
    const GAS_TOKEN = '0xa0b86991000000000000000000000000000000aa'
    const SAFE_ADDRESS = zeroPadValue('0x0000', 20)

    const captureActions = (overrides: Partial<SafeTxContextParams> = {}, isPayFromSafe = true) => {
      const ref: { current?: ReturnType<typeof useTxActions> } = {}
      const contextValue: SafeTxContextParams = {
        setSafeTx: jest.fn(),
        setSafeMessage: jest.fn(),
        setSafeMessageHash: jest.fn(),
        setSafeTxError: jest.fn(),
        setNonce: jest.fn(),
        setNonceNeeded: jest.fn(),
        setSafeTxGas: jest.fn(),
        setTxOrigin: jest.fn(),
        isReadOnly: false,
        feeGasToken: GAS_TOKEN,
        setFeeGasToken: jest.fn(),
        ...overrides,
      }
      const Harness = () => {
        ref.current = useTxActions()
        return null
      }
      const feePayer = { isPayFromSafe } as GasPayerSelection
      render(
        createElement(
          FeePayerContext.Provider,
          { value: feePayer },
          createElement(SafeTxContext.Provider, { value: contextValue }, createElement(Harness)),
        ),
      )
      return ref
    }

    const setupPayFromSafeChain = () => {
      // Safe-pays requires a relayer that lists PAY_FROM_SAFE.
      const payFromSafeChain = chainBuilder()
        .with({
          chainId: '1',
          relayer: {
            type: 'RELAY_FEE',
            safeCreationSponsored: false,
            safeTransactionSponsored: false,
            enableTenderlySimulationBeforeRelay: false,
            gasPaymentOptions: ['SUBSCRIPTION', 'PAY_FROM_SAFE'],
          },
        })
        .build()
      jest.spyOn(useChains, 'useCurrentChain').mockReturnValue(payFromSafeChain)
      jest.spyOn(useSafeInfoHook, 'default').mockImplementation(() => ({
        safe: {
          ...extendedSafeInfo,
          version: '1.3.0',
          address: { value: SAFE_ADDRESS },
          nonce: 100,
          threshold: 2,
          owners: [{ value: zeroPadValue('0x0123', 20) }, { value: zeroPadValue('0x0456', 20) }],
          chainId: '1',
        },
        safeAddress: SAFE_ADDRESS,
        safeError: undefined,
        safeLoading: false,
        safeLoaded: true,
      }))
    }

    it('invokes resolveFeeParams on first-signer sign when the Safe-pays guards pass', async () => {
      setupPayFromSafeChain()
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(false))

      const mergedTx = createSafeTx()
      mockResolveFeeParams.mockResolvedValue(mergedTx)

      const signSpy = jest.spyOn(txSender, 'dispatchTxSigning').mockResolvedValue(mergedTx)
      jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)

      const ref = captureActions()
      await ref.current!.signTx(createSafeTx())

      expect(mockResolveFeeParams).toHaveBeenCalledWith(
        expect.objectContaining({ gasToken: GAS_TOKEN, numberSignatures: 2 }),
      )
      expect(signSpy).toHaveBeenCalledWith(mergedTx, expect.anything(), undefined, undefined)
    })

    it("confirms the proposer's tx unchanged, never re-quoting it, even with the Safe paying picked", async () => {
      setupPayFromSafeChain()
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(false))

      const resolveFeeParams = jest.fn()
      mockFeatureResolve(resolveFeeParams)

      const proposal = createSafeTx()
      const signSpy = jest.spyOn(txSender, 'dispatchTxSigning').mockResolvedValue(proposal)
      const proposeSpy = jest.spyOn(txSender, 'dispatchTxProposal')
      const confirmSpy = jest
        .spyOn(txSender, 'dispatchTxConfirmation')
        .mockImplementation((() =>
          Promise.resolve({ txId: 'proposal-id' })) as unknown as typeof txSender.dispatchTxConfirmation)

      const ref = captureActions()
      const { txId } = await ref.current!.signTx(proposal, 'proposal-id')

      expect(resolveFeeParams).not.toHaveBeenCalled()
      expect(signSpy).toHaveBeenCalledWith(proposal, expect.anything(), 'proposal-id', undefined)
      expect(proposeSpy).not.toHaveBeenCalled()
      expect(confirmSpy).toHaveBeenCalledWith(expect.objectContaining({ txId: 'proposal-id' }))
      expect(txId).toBe('proposal-id')
    })

    it('puts the Safe-pays fee in the payload the proposer signs, when the proposer picks Safe account', async () => {
      setupPayFromSafeChain()
      const proposerWallet = {
        label: 'MetaMask',
        chainId: '1',
        address: zeroPadValue('0x0789', 20),
        provider: MockEip1193Provider,
      } as ConnectedWallet
      jest.spyOn(wallet, 'default').mockReturnValue(proposerWallet)

      const mergedTx = createSafeTx()
      const resolveFeeParams = jest.fn().mockResolvedValue(mergedTx)
      mockFeatureResolve(resolveFeeParams)

      const signSpy = jest.spyOn(txSender, 'dispatchProposerTxSigning').mockResolvedValue(mergedTx)
      const proposeSpy = jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() =>
          Promise.resolve({ txId: 'proposal-id' })) as unknown as typeof txSender.dispatchTxProposal)

      const ref = captureActions()
      await ref.current!.signProposerTx(createSafeTx(), 'origin')

      expect(resolveFeeParams).toHaveBeenCalledWith(expect.objectContaining({ gasToken: GAS_TOKEN }))
      expect(signSpy).toHaveBeenCalledWith(mergedTx, proposerWallet, undefined)
      expect(proposeSpy).toHaveBeenCalledWith(expect.objectContaining({ safeTx: mergedTx }))
    })

    it("confirms the proposer's tx when the first signer leaves the signer paying", async () => {
      setupPayFromSafeChain()
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(false))
      mockFeatureResolve(jest.fn())

      const signedTx = createSafeTx()
      jest.spyOn(txSender, 'dispatchTxSigning').mockResolvedValue(signedTx)
      const proposeSpy = jest.spyOn(txSender, 'dispatchTxProposal')
      const confirmSpy = jest
        .spyOn(txSender, 'dispatchTxConfirmation')
        .mockImplementation((() =>
          Promise.resolve({ txId: 'proposal-id' })) as unknown as typeof txSender.dispatchTxConfirmation)

      const ref = captureActions({ feeGasToken: undefined }, false)
      const { txId } = await ref.current!.signTx(createSafeTx(), 'proposal-id')

      expect(proposeSpy).not.toHaveBeenCalled()
      expect(confirmSpy).toHaveBeenCalledWith(expect.objectContaining({ txId: 'proposal-id' }))
      expect(txId).toBe('proposal-id')
    })

    it('skips the merge for confirmers (safeTx already has a signature)', async () => {
      setupPayFromSafeChain()
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(false))

      jest.spyOn(txSender, 'dispatchTxSigning').mockImplementation((tx) => Promise.resolve(tx))
      jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)

      const signedTx = createSafeTx()
      signedTx.addSignature({
        signer: zeroPadValue('0x0123', 20),
        data: '0x01',
        staticPart: () => '0x01',
        dynamicPart: () => '',
        isContractSignature: false,
      })

      const ref = captureActions()
      await ref.current!.signTx(signedTx)

      expect(mockResolveFeeParams).not.toHaveBeenCalled()
    })

    it('skips the merge in signer-pays mode', async () => {
      setupPayFromSafeChain()
      jest.spyOn(walletHooks, 'isSmartContractWallet').mockReturnValue(Promise.resolve(false))

      jest.spyOn(txSender, 'dispatchTxSigning').mockImplementation((tx) => Promise.resolve(tx))
      jest
        .spyOn(txSender, 'dispatchTxProposal')
        .mockImplementation((() => Promise.resolve({ txId: '123' })) as unknown as typeof txSender.dispatchTxProposal)

      const ref = captureActions({ feeGasToken: undefined }, false)
      await ref.current!.signTx(createSafeTx())

      expect(mockResolveFeeParams).not.toHaveBeenCalled()
    })
  })
})
