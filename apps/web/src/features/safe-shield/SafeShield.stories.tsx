import type { Meta, StoryObj } from '@storybook/react'
import { SafeShieldDisplay } from './components/SafeShieldDisplay'
import {
  FullAnalysisBuilder,
  ContractAnalysisBuilder,
  RecipientAnalysisBuilder,
} from '@safe-global/utils/features/safe-shield/builders'
import { ThreatAnalysisBuilder } from '@safe-global/utils/features/safe-shield/builders/threat-analysis.builder'
import { faker } from '@faker-js/faker'
import type { GuardVerdict } from './hooks/useGuardPolicyChecks'
import type { GuardedTransfer } from './utils/toGuardedTransaction'
import { addAllowlistResults } from './utils/recipientAllowlistResults'
import { StoreDecorator } from '@/stories/storeDecorator'
import { RouterDecorator } from '@/stories/routerDecorator'
import { Provider } from 'react-redux'
import { makeStore } from '@/store'
import { SafeTxContext } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTxContextParams } from '@safe-global/views/components/tx-flow/SafeTxContext'
import type { SafeTransaction } from '@safe-global/types-kit'
import { safeFixtures } from '../../../../../config/test/msw/fixtures'
import { createSafeInfoState } from '@/stories/mocks/defaults'

// Seed faker for deterministic visual regression tests
faker.seed(456)

const meta: Meta<typeof SafeShieldDisplay> = {
  title: 'Features/SafeShield',
  component: SafeShieldDisplay,
  parameters: { layout: 'centered' },
  decorators: [
    (Story, context) => (
      <StoreDecorator initialState={{}} context={context}>
        <RouterDecorator>
          <div className="bg-background rounded-lg p-4">
            <div className="w-80">
              <Story />
            </div>
          </div>
        </RouterDecorator>
      </StoreDecorator>
    ),
  ],
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

const contractAddress = faker.finance.ethereumAddress()
const recipientAddress = faker.finance.ethereumAddress()

// Checks passed
export const ChecksPassed: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.noThreat().build().threat)
      .build(),
  },
  parameters: { docs: { description: { story: 'SafeShieldWidget analyzing with no security concerns' } } },
}
export const FreePlan: Story = {
  args: { ...ChecksPassed.args, hasProFeatures: false },
  parameters: { docs: { description: { story: 'A Safe without Safe Pro: the PRO tag and the locked Pro checks' } } },
}
// Malicious threat detected
export const MaliciousThreat: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.maliciousThreat().build().threat)
      .build(),
  },
  parameters: { docs: { description: { story: 'SafeShieldWidget analyzing with malicious threat detected' } } },
}

// Moderate threat detected
export const ModerateThreat: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.moderateThreat().build().threat)
      .build(),
  },
  tags: ['skip-visual-test'],
  parameters: { docs: { description: { story: 'SafeShieldWidget analyzing with moderate threat detected' } } },
}

// Failed threat analysis
export const FailedThreatAnalysis: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.failedThreat().build().threat)
      .build(),
  },
  tags: ['skip-visual-test'],
  parameters: { docs: { description: { story: 'SafeShieldWidget when threat analysis fails' } } },
}

// Ownership change
export const OwnershipChange: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.ownershipChange().build().threat)
      .build(),
  },
  tags: ['skip-visual-test'],
  parameters: { docs: { description: { story: 'SafeShieldWidget when transaction will change Safe ownership' } } },
}

// Modules change
export const ModulesChange: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.moduleChange().build().threat)
      .build(),
  },
  tags: ['skip-visual-test'],
  parameters: { docs: { description: { story: 'SafeShieldWidget when transaction will change Safe modules' } } },
}

// Mastercopy change
export const MastercopyChange: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.masterCopyChange().build().threat)
      .build(),
  },
  tags: ['skip-visual-test'],
  parameters: { docs: { description: { story: 'SafeShieldWidget when transaction will change Safe mastercopy' } } },
}

// Unverified contract with warnings
export const UnverifiedContract: Story = {
  args: {
    ...FullAnalysisBuilder.unverifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .build(),
  },
  tags: ['skip-visual-test'],
  parameters: { docs: { description: { story: 'SafeShieldWidget analyzing an unverified contract' } } },
}

// Unable to verify contract
export const UnableToVerifyContract: Story = {
  args: {
    ...FullAnalysisBuilder.verificationUnavailableContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.noThreat().build().threat)
      .build(),
  },
  tags: ['skip-visual-test'],
  parameters: {
    docs: { description: { story: 'SafeShieldWidget when unable to verify a contract due to verification failure' } },
  },
}

// Contract loading state
export const Loading: Story = {
  args: {
    recipient: [undefined, undefined, true],
    contract: [undefined, undefined, true],
    threat: [undefined, undefined, true],
    deadlock: [undefined, undefined, true],
  },
  parameters: {
    docs: {
      description: {
        story: 'SafeShieldWidget in cotnract analysis loading state while analyzing transaction security',
      },
    },
  },
}

// Empty state
export const Empty: Story = {
  args: { ...FullAnalysisBuilder.empty().build() },
  parameters: { docs: { description: { story: 'SafeShieldWidget when no transaction is available to analyze' } } },
}

// Unofficial fallback handler
export const UnofficialFallbackHandler: Story = {
  args: {
    ...FullAnalysisBuilder.unofficialFallbackHandlerContract(contractAddress)
      .threat(FullAnalysisBuilder.noThreat().build().threat)
      .build(),
  },
  tags: ['skip-visual-test'],
  parameters: {
    docs: { description: { story: 'SafeShieldWidget when transaction sets an unofficial fallback handler' } },
  },
}

// Multiple results for the same contract with different severity
export const MultipleIssues: Story = {
  args: {
    ...FullAnalysisBuilder.delegatecallContract(contractAddress)
      .contract(ContractAnalysisBuilder.unverifiedContract(contractAddress).build())
      .contract(ContractAnalysisBuilder.knownContract(contractAddress).build())
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .recipient(RecipientAnalysisBuilder.newRecipient(recipientAddress).build())
      .recipient(RecipientAnalysisBuilder.lowActivity(recipientAddress).build())
      .recipient(RecipientAnalysisBuilder.incompatibleSafe(recipientAddress).build())
      .threat(FullAnalysisBuilder.moduleChange().build().threat)
      .build(),
  },
  tags: ['skip-visual-test'],
  parameters: {
    docs: {
      description: {
        story: 'SafeShieldWidget displaying multiple results for the same contract with different severity',
      },
    },
  },
}

export const MultipleCounterparties: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .contract(ContractAnalysisBuilder.verifiedContract(faker.finance.ethereumAddress()).build())
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .recipient(RecipientAnalysisBuilder.knownRecipient(faker.finance.ethereumAddress()).build())
      .recipient(RecipientAnalysisBuilder.newRecipient(recipientAddress).build())
      .recipient(RecipientAnalysisBuilder.newRecipient(faker.finance.ethereumAddress()).build())
      .recipient(RecipientAnalysisBuilder.lowActivity(recipientAddress).build())
      .recipient(RecipientAnalysisBuilder.incompatibleSafe(recipientAddress).build())
      .threat(FullAnalysisBuilder.moderateThreat().build().threat)
      .build(),
  },
  tags: ['skip-visual-test'],
  parameters: {
    docs: {
      description: {
        story: 'SafeShieldWidget displaying multiple results for the same contract with different severity',
      },
    },
  },
}

export const ThreatAnalysisWithError: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(ThreatAnalysisBuilder.failedThreatWithError())
      .build(),
  },
  tags: ['skip-visual-test'],
  parameters: {
    docs: {
      description: {
        story:
          'SafeShieldWidget displaying threat analysis failure with error details dropdown. Click "Show details" to view the error message.',
      },
    },
  },
}

// Hypernative guard - logged in
export const HypernativeGuardActive: Story = {
  args: {
    ...FullAnalysisBuilder.empty()
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.noThreat().build().threat)
      .threat(FullAnalysisBuilder.customChecksPassed().build().threat)
      .build(),
    hypernativeAuth: {
      isAuthenticated: true,
      isTokenExpired: false,
      isSessionRejected: false,
      initiateLogin: () => {},
      logout: () => {},
    },
  },
  tags: ['skip-visual-test'],
  parameters: {
    docs: {
      description: {
        story: 'SafeShieldWidget when Hypernative guard is enabled and user is authenticated',
      },
    },
  },
}

// Hypernative guard - not logged in
export const HypernativeNotLoggedIn: Story = {
  args: {
    ...FullAnalysisBuilder.empty()
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.noThreat().build().threat)
      .build(),
    hypernativeAuth: {
      isAuthenticated: false,
      isTokenExpired: false,
      isSessionRejected: false,
      initiateLogin: () => {
        console.log('Initiate login clicked')
      },
      logout: () => {
        console.log('Logout clicked')
      },
    },
  },
  tags: ['skip-visual-test'],
  parameters: {
    docs: {
      description: {
        story: 'SafeShieldWidget when Hypernative guard is enabled and user is not authenticated',
      },
    },
  },
}

// Hypernative guard - logged in with malicious result
export const HypernativeMaliciousThreat: Story = {
  args: {
    ...FullAnalysisBuilder.empty()
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(
        FullAnalysisBuilder.maliciousThreat().customCheck(ThreatAnalysisBuilder.customChecksPassed()).build().threat,
      )
      .build(),
    hypernativeAuth: {
      isAuthenticated: true,
      isTokenExpired: false,
      isSessionRejected: false,
      initiateLogin: () => {},
      logout: () => {},
    },
  },
  tags: ['skip-visual-test'],
  parameters: {
    docs: {
      description: {
        story:
          'SafeShieldWidget when Hypernative guard is enabled, user is authenticated, and there is a critical contract check result',
      },
    },
  },
}

// Top-3 cap + overflow row: 5 THREAT + 4 CUSTOM_CHECKS findings.
// useSafeShieldAssessmentUrl reads from SafeTxContext + safeInfoSlice to compute
// the Hypernative URL, so the decorator below seeds both.
const overflowMockSafeTx = {
  addSignature: () => {},
  encodedSignatures: () => '',
  getSignature: () => undefined,
  signatures: new Map(),
  data: {
    to: '0x00000000000000000000000000000000000000aa',
    value: '0',
    data: '0x',
    operation: 0,
    safeTxGas: '0',
    baseGas: '0',
    gasPrice: '0',
    gasToken: '0x0000000000000000000000000000000000000000',
    refundReceiver: '0x0000000000000000000000000000000000000000',
    nonce: 0,
  },
} as unknown as SafeTransaction

const overflowSafeTxContextValue: SafeTxContextParams = {
  safeTx: overflowMockSafeTx,
  setSafeTx: () => {},
  setSafeMessage: () => {},
  setSafeMessageHash: () => {},
  setSafeTxError: () => {},
  setNonce: () => {},
  setNonceNeeded: () => {},
  setSafeTxGas: () => {},
  setTxOrigin: () => {},
  isReadOnly: false,
  setFeeGasToken: () => {},
}

const overflowStore = makeStore({
  safeInfo: createSafeInfoState(safeFixtures.efSafe),
})

export const OverflowFindings: Story = {
  args: {
    ...FullAnalysisBuilder.empty().threat(ThreatAnalysisBuilder.overflowFindings()).build(),
    hypernativeAuth: {
      isAuthenticated: true,
      isTokenExpired: false,
      isSessionRejected: false,
      initiateLogin: () => {},
      logout: () => {},
    },
  },
  decorators: [
    (Story) => (
      <Provider store={overflowStore}>
        <SafeTxContext.Provider value={overflowSafeTxContextValue}>
          <Story />
        </SafeTxContext.Provider>
      </Provider>
    ),
  ],
  tags: ['skip-visual-test'],
  parameters: {
    docs: {
      description: {
        story:
          '5 THREAT + 4 CUSTOM_CHECKS findings — both sections should cap at top 3 and show "+N More" overflow row linking to Hypernative.',
      },
    },
  },
}

// Hypernative guard - logged in with custom check failed result
export const HypernativeCustomCheckFailed: Story = {
  args: {
    ...FullAnalysisBuilder.empty()
      .recipient(RecipientAnalysisBuilder.knownRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.customCheckFailed().build().threat)
      .build(),
    hypernativeAuth: {
      isAuthenticated: true,
      isTokenExpired: false,
      isSessionRejected: false,
      initiateLogin: () => {},
      logout: () => {},
    },
  },
  tags: ['skip-visual-test'],
  parameters: {
    docs: {
      description: {
        story:
          'SafeShieldWidget when Hypernative guard is enabled, user is authenticated, and there is a custom check failed result',
      },
    },
  },
}

export const NewRecipient: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.newRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.noThreat().build().threat)
      .build(),
  },
  parameters: { docs: { description: { story: 'SafeShieldWidget when the Safe has never sent to the recipient' } } },
}

export const RecurringRecipient: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.recurringRecipient(recipientAddress).build())
      .threat(FullAnalysisBuilder.noThreat().build().threat)
      .build(),
  },
  parameters: { docs: { description: { story: 'SafeShieldWidget when the Safe has sent to the recipient before' } } },
}

export const BridgeIncompatibleSafe: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.incompatibleSafe(recipientAddress).build())
      .threat(FullAnalysisBuilder.noThreat().build().threat)
      .build(),
  },
  parameters: {
    docs: { description: { story: 'SafeShieldWidget when the Safe cannot be created on the bridge target chain' } },
  },
}

export const BridgeMissingOwnership: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.missingOwnership(recipientAddress).build())
      .threat(FullAnalysisBuilder.noThreat().build().threat)
      .build(),
  },
  parameters: {
    docs: { description: { story: 'SafeShieldWidget when the Safe does not exist on the bridge target chain' } },
  },
}

export const BridgeUnsupportedNetwork: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.unsupportedNetwork(recipientAddress).build())
      .threat(FullAnalysisBuilder.noThreat().build().threat)
      .build(),
  },
  parameters: {
    docs: { description: { story: 'SafeShieldWidget when the wallet does not support the bridge target chain' } },
  },
}

export const BridgeDifferentSetup: Story = {
  args: {
    ...FullAnalysisBuilder.verifiedContract(contractAddress)
      .recipient(RecipientAnalysisBuilder.differentSafeSetup(recipientAddress).build())
      .threat(FullAnalysisBuilder.noThreat().build().threat)
      .build(),
  },
  parameters: {
    docs: {
      description: { story: 'SafeShieldWidget when the Safe has other owners or threshold on the bridge target chain' },
    },
  },
}

const secondRecipientAddress = faker.finance.ethereumAddress()

const allowlistTransfer = (recipient: string): GuardedTransfer => ({
  recipient,
  method: 'transfer',
  call: { to: contractAddress, value: '0', data: '0x', operation: 0 },
})

const allowlistArgs = (verdict: GuardVerdict, recipients = [recipientAddress]): Story['args'] => {
  const analysis = Object.assign(
    {},
    ...recipients.map((recipient) => RecipientAnalysisBuilder.knownRecipient(recipient).build()[0]),
  )
  return {
    ...FullAnalysisBuilder.empty().threat(FullAnalysisBuilder.noThreat().build().threat).build(),
    recipient: [
      addAllowlistResults(analysis, recipients.map(allowlistTransfer), verdict, () => 'USDC'),
      undefined,
      false,
    ],
    isBlockedByPolicyGuard: verdict.status === 'blocked',
  }
}

export const RecipientOnAllowlist: Story = {
  args: allowlistArgs({ status: 'allowed' }),
  parameters: { docs: { description: { story: 'SafeShieldWidget when the allowlist allows the recipient' } } },
}

export const RecipientNotOnAllowlist: Story = {
  args: allowlistArgs(
    {
      status: 'blocked',
      refusal: { status: 'no-policy' },
      refusedTransfers: [{ ...allowlistTransfer(secondRecipientAddress), refusal: { status: 'no-policy' } }],
      uncheckedTransfers: [],
      refusedOtherCalls: [],
    },
    [recipientAddress, secondRecipientAddress],
  ),
  parameters: {
    docs: { description: { story: 'SafeShieldWidget when a batch pays one recipient that is not on the allowlist' } },
  },
}

export const GasRefundBlockedByAllowlist: Story = {
  args: allowlistArgs({
    status: 'blocked',
    refusal: { status: 'unsupported', reason: 'NonZeroGasPrice' },
    refusedTransfers: [],
    uncheckedTransfers: [],
    refusedOtherCalls: [],
  }),
  parameters: {
    docs: {
      description: { story: 'SafeShieldWidget when the allowlist blocks an allowed recipient because of a gas refund' },
    },
  },
}

export const AllowlistCheckFailed: Story = {
  args: allowlistArgs({ status: 'failed' }),
  parameters: { docs: { description: { story: 'SafeShieldWidget when the allowlist could not be checked' } } },
}

const refusedAction = { call: { to: contractAddress, value: '0', data: '0x095ea7b3', operation: 0 } }

export const TransactionBlockedByAllowlist: Story = {
  args: allowlistArgs(
    {
      status: 'blocked',
      refusal: { status: 'no-policy' },
      refusedTransfers: [],
      uncheckedTransfers: [],
      refusedOtherCalls: [refusedAction],
    },
    [recipientAddress, secondRecipientAddress],
  ),
  parameters: {
    docs: {
      description: { story: 'SafeShieldWidget when a batch pays allowed recipients and includes a refused action' },
    },
  },
}

export const TransactionAndRecipientBlockedByAllowlist: Story = {
  args: allowlistArgs(
    {
      status: 'blocked',
      refusal: { status: 'no-policy' },
      refusedTransfers: [{ ...allowlistTransfer(secondRecipientAddress), refusal: { status: 'no-policy' } }],
      uncheckedTransfers: [],
      refusedOtherCalls: [refusedAction],
    },
    [recipientAddress, secondRecipientAddress],
  ),
  parameters: {
    docs: {
      description: { story: 'SafeShieldWidget when a batch includes a blocked recipient and a refused action' },
    },
  },
}
