import { useEffect, useState } from 'react'
import { useAppDispatch } from '@/store'
import { PendingStatus, setPendingTx } from '@/store/pendingTxsSlice'
import NestedTxSuccessScreen from '@/components/tx-flow/flows/NestedTxSuccessScreen'
import { setSafeSDK } from '@/hooks/coreSDK/safeCoreSDK'
import { setWeb3ReadOnly } from '@/hooks/wallets/web3ReadOnly'
import type { Meta, StoryObj } from '@storybook/react'
import AssetsIcon from '@safe-global/views/assets/images/sidebar/assets.svg'
import TxModalDialog from '@safe-global/views/components/common/TxModalDialog'
import { http, HttpResponse } from 'msw'
import { RecipientAnalysisBuilder } from '@safe-global/utils/features/safe-shield/builders'
import { ThreatAnalysisBuilder } from '@safe-global/utils/features/safe-shield/builders/threat-analysis.builder'
import { ThreatAnalysisResultBuilder } from '@safe-global/utils/features/safe-shield/builders/threat-analysis-result.builder'
import { Severity, ThreatStatus } from '@safe-global/utils/features/safe-shield/types'
import { createMockStory } from '@/stories/mocks'
import { SAFE_ADDRESSES } from '../../../../../../../config/test/msw/fixtures'
import { NestedPrototypeTxFlow } from './NestedPrototypeTxFlow'
import { PARENT_SAFE, PrototypeOptions } from './NestedConfirmTxReceipt'

const { address: SAFE_ADDRESS, chainId: CHAIN_ID } = SAFE_ADDRESSES.efSafe
const RECIPIENT = '0x6a5602335a878ADDCa4BF63a050E34946B56B5bC'
const SIGNED_TX_ID = 'prototype-nested-signing'

// Safe Shield answers "checks passed", and the Safe account is in your accounts, as for a real signer
const setup = createMockStory({
  scenario: 'efSafe',
  wallet: 'owner',
  shadcn: true,
  store: {
    addedSafes: { [CHAIN_ID]: { [SAFE_ADDRESS]: { owners: [], threshold: 1 } } },
    // In the address book, so Copilot passes the recipient check and turns green
    addressBook: { [CHAIN_ID]: { [RECIPIENT]: 'Vendor' } },
  },
  handlers: [
    http.post('*/v1/chains/:chainId/security/:safeAddress/counterparty-analysis', () =>
      HttpResponse.json({ recipient: RecipientAnalysisBuilder.knownRecipient(RECIPIENT).build()[0], contract: {} }),
    ),
    http.post('*/v1/chains/:chainId/security/:safeAddress/threat-analysis', () =>
      HttpResponse.json({
        ...ThreatAnalysisBuilder.noThreat()[0],
        BALANCE_CHANGE: [{ asset: { type: 'NATIVE', symbol: 'ETH' }, in: [], out: [{ value: '0.1' }] }],
      }),
    ),
  ],
})

const NestedSigningFlow = ({
  hardwareWallet,
  hashMismatch,
  ideal,
}: {
  hardwareWallet: boolean
  hashMismatch: boolean
  ideal: boolean
}) => {
  // The shared mock sets an empty SDK after this effect runs; the hash rows need getContractVersion
  // No top bar in Storybook, so the modal starts at the top instead of under an empty strip
  useEffect(() => {
    document.documentElement.style.setProperty('--topbar-height', '0px')
    return () => {
      document.documentElement.style.removeProperty('--topbar-height')
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setSafeSDK({ getContractVersion: () => '1.3.0' } as never)
      // Safe Shield waits for a network connection before it checks the transaction
      setWeb3ReadOnly({ getTransactionCount: async () => 100 } as never)
    }, 0)
    return () => clearTimeout(timer)
  }, [])

  const dispatch = useAppDispatch()
  const [signed, setSigned] = useState(false)

  // What SignForm stores after the Safe account that owns this one approves the transaction
  const onSigned = () => {
    dispatch(
      setPendingTx({
        txId: SIGNED_TX_ID,
        chainId: CHAIN_ID,
        safeAddress: SAFE_ADDRESS,
        nonce: 62,
        signerAddress: PARENT_SAFE,
        txHashOrParentSafeTxHash: '0x' + 'ab'.repeat(32),
        executed: false,
        method: 'approveHash',
        status: PendingStatus.NESTED_SIGNING,
      }),
    )
    setSigned(true)
  }

  return (
    <PrototypeOptions.Provider value={{ hardwareWallet, hashMismatch, ideal, onSigned }}>
      <TxModalDialog open fullWidth>
        {signed ? (
          <NestedTxSuccessScreen txId={SIGNED_TX_ID} />
        ) : (
          <NestedPrototypeTxFlow icon={AssetsIcon} subtitle="Send tokens" />
        )}
      </TxModalDialog>
    </PrototypeOptions.Provider>
  )
}

const meta = {
  title: 'Prototype/Nested Safe signing',
  component: NestedSigningFlow,
  decorators: [setup.decorator],
  parameters: { layout: 'fullscreen', ...setup.parameters },
  globals: { theme: 'light' },
  args: { hardwareWallet: false, hashMismatch: false, ideal: false },
} satisfies Meta<typeof NestedSigningFlow>

export default meta
type Story = StoryObj<typeof meta>

/** The signing step, then the screen after you confirm in the wallet. */
export const BrowserWallet: Story = { args: { ideal: true } }

/** The wallet request doesn't match the transaction: signing is blocked. */
export const BrowserWalletMismatch: Story = {
  args: { ideal: true, hashMismatch: true },
  parameters: {
    msw: {
      handlers: [
        http.post('*/v1/chains/:chainId/security/:safeAddress/threat-analysis', () =>
          HttpResponse.json({
            THREAT: [
              new ThreatAnalysisResultBuilder()
                .type(ThreatStatus.MALICIOUS)
                .severity(Severity.CRITICAL)
                .title("Approval details don't match")
                .description("What your signer wallet would sign isn't this transaction. Don't sign it.")
                .build(),
            ],
            BALANCE_CHANGE: [{ asset: { type: 'NATIVE', symbol: 'ETH' }, in: [], out: [{ value: '0.1' }] }],
          }),
        ),
        ...setup.parameters.msw.handlers,
      ],
    },
  },
}
