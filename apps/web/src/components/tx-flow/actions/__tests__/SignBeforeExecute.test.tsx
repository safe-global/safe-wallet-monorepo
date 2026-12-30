import type * as SplitMenuButtonModule from '@safe-global/views/components/common/SplitMenuButton'
import type { MockedFunction } from 'vitest'
import { type ReactElement } from 'react'
import { act, render, screen } from '@/tests/test-utils'
import { faker } from '@faker-js/faker'
import type { SafeTransaction } from '@safe-global/types-kit'
import TxFlowProvider from '@/components/tx-flow/TxFlowProvider'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import { SlotProvider } from '@safe-global/views/components/tx-flow/slots/SlotProvider'
import type { SignerWallet } from '@/components/common/WalletProvider/WalletContext'
import { ComboSubmit } from '../ComboSubmit'
import SignSlot from '../Sign'
import ExecuteSlot from '../Execute'
import { extendedSafeInfoBuilder } from '@/tests/builders/safe'
import { safeSignatureBuilder, safeTxBuilder } from '@/tests/builders/safeTx'
import useSafeInfo from '@/hooks/useSafeInfo'
import { useSigner } from '@/hooks/wallets/useWallet'
import * as walletUtils from '@/utils/wallets'
import { useImmediatelyExecutable } from '@/components/tx/shared/hooks'

vi.mock('@/hooks/useChains', () => ({
  default: vi.fn(() => ({ configs: [] })),
  useCurrentChain: vi.fn(() => ({ chainId: '1', features: [] })),
  useHasFeature: vi.fn(() => false),
}))

vi.mock('@/hooks/wallets/useWallet', () => ({
  default: vi.fn(),
  useSigner: vi.fn(),
}))

vi.mock('@/features/counterfactual/public/hooks/useIsCounterfactualSafe', () => ({
  default: vi.fn(() => false),
}))

vi.mock('@/features/safe-shield/public/hooks/useSafeShield', async () => ({
  ...(await vi.importActual('@/features/safe-shield/public/hooks/useSafeShield')),
  useSafeShield: vi.fn(() => ({ needsRiskConfirmation: false, isRiskConfirmed: false })),
}))

vi.mock('@/hooks/useTxDetails', () => ({ default: vi.fn(() => [undefined, undefined, false]) }))

vi.mock('@/hooks/useIsSafeOwner', () => ({ default: vi.fn(() => true) }))

vi.mock('@/hooks/useProposers', () => ({
  default: vi.fn(),
  useIsWalletProposer: vi.fn(() => false),
}))

vi.mock('@/hooks/useSafeInfo')

vi.mock('@/hooks/useValidateTxData', () => ({ useValidateTxData: vi.fn(() => [undefined, undefined, false]) }))

vi.mock('@/services/local-storage/useLocalStorage', () => ({
  default: vi.fn(() => [undefined, vi.fn()]),
}))

vi.mock('@/components/tx/shared/hooks', () => ({
  useAlreadySigned: vi.fn(() => false),
  useImmediatelyExecutable: vi.fn(() => false),
  useValidateNonce: vi.fn(() => true),
  useIsExecutionLoop: vi.fn(() => false),
  useTxActions: vi.fn(() => ({
    signTx: vi.fn(),
    executeTx: vi.fn(),
    signProposerTx: vi.fn(),
    proposeTx: vi.fn(),
  })),
}))

vi.mock('@/components/common/CheckWallet', () => ({
  default: ({ children }: { children: (ok: boolean) => ReactElement }) => children(true),
}))

vi.mock('../Execute/ExecuteForm', async () => {
  const SplitMenuButton = (
    await vi.importActual<typeof SplitMenuButtonModule>('@safe-global/views/components/common/SplitMenuButton')
  ).default
  return {
    default: ({ options, slotId }: { options: Array<{ id: string; label?: string }>; slotId?: string }) => (
      <SplitMenuButton options={options} selected={slotId} />
    ),
  }
})

const mockUseSafeInfo = useSafeInfo as MockedFunction<typeof useSafeInfo>
const mockUseSigner = useSigner as MockedFunction<typeof useSigner>
const mockUseImmediatelyExecutable = useImmediatelyExecutable as MockedFunction<typeof useImmediatelyExecutable>
const mockIsSmartContractWallet = vi.spyOn(walletUtils, 'isSmartContractWallet')

const buildSafeTx = (signatureCount: number): SafeTransaction => {
  const signatures = Array.from({ length: signatureCount }, () => safeSignatureBuilder().build())
  return safeTxBuilder()
    .with({ signatures: new Map(signatures.map((signature) => [signature.signer, signature])) })
    .build()
}

const buildTxId = () => `multisig_${faker.finance.ethereumAddress()}_${faker.string.hexadecimal({ length: 64 })}`

const buildSafeTxContext = (safeTx: SafeTransaction): SafeTxContextParams => ({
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
})

const mockSafe = (threshold: number) => {
  const safe = extendedSafeInfoBuilder().build()
  mockUseSafeInfo.mockReturnValue({
    safe: { ...safe, threshold },
    safeAddress: safe.address.value,
    safeLoading: false,
    safeLoaded: true,
    safeError: undefined,
  } as ReturnType<typeof useSafeInfo>)
}

type SignerCase = {
  name: string
  signer: Omit<SignerWallet, 'address' | 'provider'>
  isSmartContract: boolean
  executesAsLastSigner: boolean
}

const signerCases: SignerCase[] = [
  { name: 'an EOA', signer: { chainId: '1' }, isSmartContract: false, executesAsLastSigner: true },
  {
    name: 'a parent Safe connected in-app',
    signer: { chainId: '1', isSafe: true },
    isSmartContract: true,
    executesAsLastSigner: false,
  },
  {
    name: 'a parent Safe connected over WalletConnect',
    signer: { chainId: '1', isConnectedSafe: true, threshold: 1 },
    isSmartContract: true,
    executesAsLastSigner: false,
  },
  { name: 'a smart-contract wallet', signer: { chainId: '1' }, isSmartContract: true, executesAsLastSigner: true },
]

type FlowCase = {
  name: string
  threshold: number
  signatureCount: number
  isQueued: boolean
  isExecutable: boolean
}

const unsignedFlowCases: FlowCase[] = [
  { name: 'a new tx on a 1/n Safe', threshold: 1, signatureCount: 0, isQueued: false, isExecutable: false },
  { name: 'a queued unsigned tx on a 1/n Safe', threshold: 1, signatureCount: 0, isQueued: true, isExecutable: true },
  { name: 'a new tx on an m/n Safe', threshold: 2, signatureCount: 0, isQueued: false, isExecutable: false },
  {
    name: 'an m/n tx still missing other signatures',
    threshold: 3,
    signatureCount: 1,
    isQueued: true,
    isExecutable: false,
  },
]

const lastSignerFlow: FlowCase = {
  name: 'the last missing signature of an m/n Safe',
  threshold: 2,
  signatureCount: 1,
  isQueued: true,
  isExecutable: true,
}

const renderSubmit = ({ threshold, signatureCount, isQueued, isExecutable }: FlowCase) => {
  mockSafe(threshold)
  mockUseImmediatelyExecutable.mockReturnValue(!isQueued && threshold === 1)

  return render(
    <SafeTxContext.Provider value={buildSafeTxContext(buildSafeTx(signatureCount))}>
      <TxFlowProvider
        step={0}
        data={undefined}
        prevStep={vi.fn()}
        nextStep={vi.fn()}
        txId={isQueued ? buildTxId() : undefined}
        isExecutable={isExecutable}
      >
        <SlotProvider>
          <SignSlot />
          <ExecuteSlot />
          <ComboSubmit onSubmit={vi.fn()} slotId="" />
        </SlotProvider>
      </TxFlowProvider>
    </SafeTxContext.Provider>,
  )
}

const settleSignerCheck = () => act(async () => {})

describe.each(signerCases)('Sign before execute with $name', ({ signer, isSmartContract }) => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseSigner.mockReturnValue({ ...signer, address: faker.finance.ethereumAddress(), provider: null })
    mockIsSmartContractWallet.mockResolvedValue(isSmartContract)
  })

  it.each(unsignedFlowCases)('offers only Sign for $name', async (flow) => {
    renderSubmit(flow)
    await settleSignerCheck()

    expect(screen.getByTestId('combo-submit-sign')).toHaveTextContent('Sign')
    expect(screen.queryByTestId('combo-submit-execute')).not.toBeInTheDocument()
    expect(screen.queryByTestId('combo-submit-dropdown')).not.toBeInTheDocument()
    expect(screen.queryByText('Execute')).not.toBeInTheDocument()
  })

  it('offers only Execute for a fully signed tx', async () => {
    renderSubmit({ name: 'fully signed', threshold: 2, signatureCount: 2, isQueued: true, isExecutable: true })
    await settleSignerCheck()

    expect(await screen.findByTestId('combo-submit-execute')).toHaveTextContent('Execute')
    expect(screen.queryByTestId('combo-submit-sign')).not.toBeInTheDocument()
  })
})

describe('The last missing signature of an m/n Safe', () => {
  const mockSignerCase = ({ signer, isSmartContract }: SignerCase) => {
    mockUseSigner.mockReturnValue({ ...signer, address: faker.finance.ethereumAddress(), provider: null })
    mockIsSmartContractWallet.mockResolvedValue(isSmartContract)
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each(signerCases.filter(({ executesAsLastSigner }) => executesAsLastSigner))(
    'offers Execute next to Sign to $name',
    async (signerCase) => {
      mockSignerCase(signerCase)
      renderSubmit(lastSignerFlow)
      await settleSignerCheck()

      expect(await screen.findByTestId('combo-submit-execute')).toHaveTextContent('Execute')
      expect(screen.getByTestId('combo-submit-dropdown')).toBeInTheDocument()
    },
  )

  it.each(signerCases.filter(({ executesAsLastSigner }) => !executesAsLastSigner))(
    'offers only Sign to $name',
    async (signerCase) => {
      mockSignerCase(signerCase)
      renderSubmit(lastSignerFlow)
      await settleSignerCheck()

      expect(screen.getByTestId('combo-submit-sign')).toHaveTextContent('Sign')
      expect(screen.queryByTestId('combo-submit-execute')).not.toBeInTheDocument()
    },
  )
})
