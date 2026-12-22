import type { ReactElement } from 'react'
import { ZERO_ADDRESS } from '@safe-global/utils/utils/constants'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Button } from '@safe-global/views/components/ui/button'
import ExternalLink from '@safe-global/views/components/common/ExternalLink'
import RowActionsMenuView from '@safe-global/views/features/spaces/components/SpaceQueue/RowActionsMenuView'
import type { NestedTxSlot } from './components/NestedTxSection/NestedTxSection'
import PartyIdentity from './components/PartyIdentity/PartyIdentity'
import PartyInline from './components/PartyInline/PartyInline'
import type { RenderParty } from './components/RowValue/RowValue'
import type {
  QueueTxDrawerModel,
  QueueTxParty,
  QueueTxRow,
  QueueTxSecurity,
  QueueTxSecurityIssue,
  QueueTxTechnical,
  SectionsState,
} from './types'
import { TypeSectionKind, type BatchAction, type PolicyConfigurations, type TypeSectionProps } from './variants/types'

const noop = () => {}

export const SAFE_ADDRESS = '0xfF4d10D0FeA34148Daeee39269cF1055A4c0e3E8'
const RECIPIENT = '0x11FfE7cba8C57D57f91942c99a15F97614A0A365'
export const OWNER_A = '0x295CF4F5cA849D5AeE2bc9588759C669B4a13006'
const OWNER_B = '0x283eCAf60dbB3Df501C5E4f1eD19DAfc6B4a8997'
const OWNER_C = '0x8A12D7493d0d4470e117C36Eb7dD95B6AaC66F84'
const MULTISEND = '0x85dCB0430c57C097783eF5a71f42CB59a41272b0'
export const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'

export const DEFAULT_SECTIONS: SectionsState = { mode: 'default', version: 0 }

export const renderStoryParty: RenderParty = (party: QueueTxParty, options): ReactElement =>
  options?.inline ? (
    <PartyInline
      address={party.address}
      name={party.name}
      avatar={<Identicon address={party.address} size={20} />}
      tag={options.tag}
      copied={false}
      onCopy={noop}
    />
  ) : (
    <PartyIdentity
      address={party.address}
      name={party.name}
      avatar={<Identicon address={party.address} size={20} />}
      copied={false}
      onCopy={noop}
      explorer={{ href: `https://etherscan.io/address/${party.address}`, label: 'Etherscan' }}
      onAddToAddressBook={party.name ? undefined : noop}
    />
  )

export const storySecurity: QueueTxSecurity = {
  simulation: (
    <Button variant="outline" size="xs">
      Simulate
    </Button>
  ),
  verdict: { state: 'notRun', label: 'Not run yet' },
}

export const storySlots = {
  security: storySecurity,
}

export const renderStoryMenu = (variant: 'ghost' | 'outline'): ReactElement => (
  <RowActionsMenuView nonce={42} canReplace canReject onReplace={noop} onReject={noop} labelled={{ variant }} />
)

export const readyTechnical = {
  state: 'ready',
  method: 'transfer',
  data: [
    { label: 'To', value: USDC, mono: true, party: { address: USDC, name: 'USD Coin' } },
    { label: 'Value', value: '0', mono: true },
    {
      label: 'Data',
      value: '0xa9059cbb00000000000000000000000011ffe7cba8c57d57f91942c99a15f97614a0a365',
      mono: true,
    },
    { label: 'Operation', value: '0 (call)' },
    { label: 'GasToken', value: ZERO_ADDRESS, mono: true },
    { label: 'RefundReceiver', value: ZERO_ADDRESS, mono: true },
  ],
  hashes: [
    { label: 'Domain hash', value: '0x1c2b3a4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f809', mono: true },
    {
      label: 'Message hash',
      value: '0x4b3a29180f7e6d5c4b3a29180f7e6d5c4b3a29180f7e6d5c4b3a29180f7e6d5c',
      mono: true,
    },
    { label: 'safeTxHash', value: '0x9f8e7d6c5b4a39281706f5e4d3c2b1a09f8e7d6c5b4a39281706f5e4d3c2b1a0', mono: true },
  ],
  json: '{\n  "to": "0xA0b8…eB48",\n  "value": "0"\n}',
} satisfies QueueTxTechnical

export const baseModel: QueueTxDrawerModel = {
  id: 'multisig_0xA77D_0x01',
  header: { title: 'Send 2,500 USDC', safeAddress: SAFE_ADDRESS, subtitle: 'Treasury · Ethereum' },
  alerts: [],
  summary: {
    status: { label: 'Ready to sign', tone: 'success', hint: 'Your signature is the last one needed.' },
    rows: [
      { label: 'From', value: { kind: 'party', party: { address: SAFE_ADDRESS, name: 'Treasury' } } },
      { id: 'to', label: 'To', value: { kind: 'party', party: { address: RECIPIENT } } },
      { id: 'amount', label: 'Amount', value: { kind: 'token', amount: '2,500 USDC' } },
      { label: 'Network', value: { kind: 'network', name: 'Ethereum' } },
      { id: 'nonce', label: 'Nonce', value: { kind: 'text', text: '#42' } },
      { label: 'Created', value: { kind: 'text', text: 'Dec 1, 2026, 4:00 PM · 6 days ago' } },
    ],
  },
  conflicts: { sameNonce: [] },
  issues: [],
  securityOpen: false,
  hint: 'Yours is the last signature. You can execute right after.',
  typeSection: { kind: TypeSectionKind.NONE },
  technical: readyTechnical,
  signatures: {
    count: 1,
    threshold: 2,
    tone: 'warning',
    loading: false,
    rows: [
      { id: 'created', status: 'created', name: 'Alice', time: '2 days ago' },
      { id: OWNER_A, status: 'signed', signer: { address: OWNER_A, name: 'Alice' }, time: '2 days ago' },
      { id: OWNER_B, status: 'needed', signer: { address: OWNER_B, name: 'Bob' }, you: true },
      {
        id: OWNER_C,
        status: 'needed',
        signer: { address: OWNER_C, name: 'Carol' },
        notify: { href: 'mailto:carol@example.com?subject=Your%20signature%20is%20needed' },
      },
    ],
    meta: '1 more from 2 signers',
  },
}

export const SECURITY_ISSUES = {
  lookalike: {
    id: 'lookalike',
    severity: 'critical',
    blocking: true,
    title: 'This may be a malicious transaction',
    description: 'It looks like an earlier transaction but sends somewhere else. Check every address before signing.',
    row: 'to',
    tag: 'Lookalike',
  },
  untrusted: {
    id: 'untrusted',
    severity: 'critical',
    blocking: true,
    title: 'Untrusted transaction',
    description:
      'This transaction is unsigned and could have been created by anyone. To avoid phishing, only sign it if you trust the source of the link.',
  },
  delegate: {
    id: 'delegate',
    severity: 'warning',
    blocking: true,
    title: 'Unexpected delegate call',
    description: 'This transaction calls a smart contract that will be able to modify your Safe account.',
    link: { href: 'https://help.safe.global', label: 'Learn more' },
  },
  unverifiedToken: {
    id: 'unverifiedToken',
    severity: 'warning',
    blocking: true,
    title: 'Unverified token',
    description: "The token isn't on the default token list. Check its address before signing.",
    row: 'amount',
    tag: 'Unverified',
  },
  toSelf: {
    id: 'toSelf',
    severity: 'info',
    blocking: false,
    title: 'Sends to this Safe',
    description: 'The recipient is this Safe account.',
    row: 'to',
    tag: 'This Safe',
  },
  trustedDelegate: {
    id: 'trustedDelegate',
    severity: 'ok',
    blocking: false,
    title: 'Delegate call',
    description: 'This transaction calls a smart contract that will be able to modify your Safe account.',
  },
} satisfies Record<string, QueueTxSecurityIssue>

export const conflictsModel: QueueTxDrawerModel = {
  ...baseModel,
  summary: { ...baseModel.summary, status: undefined },
  hint: undefined,
  conflicts: {
    runsAfter: { nonce: 40, earlier: 2, blocked: true, detail: 'Add owner', onOpen: noop },
    sameNonce: [{ id: 'other', nonce: 42, label: 'Reject #42', signatures: '0 of 2 signed', onOpen: noop }],
  },
  issues: [],
  note: { text: 'Monthly payroll for the design contractors.', author: 'Alice', date: 'Nov 30, 2026' },
}

const nativeTransfer = (id: string): BatchAction => ({
  id,
  method: 'Native transfer',
  to: { address: RECIPIENT },
  value: { kind: 'text', text: '0.1 ETH' },
  parameters: [],
  transfer: { amount: '0.1 ETH', symbol: 'ETH', recipient: { address: RECIPIENT } },
})

const usdcTransfer = (id: string): BatchAction => ({
  id,
  method: 'transfer',
  call: 'transfer',
  to: { address: USDC, name: 'USD Coin' },
  parameters: [
    { id: 'parameter-0', label: 'to', value: { kind: 'party', party: { address: OWNER_A } } },
    { id: 'parameter-1', label: 'value', value: { kind: 'mono', text: '1500000000' } },
  ],
  transfer: { amount: '1,500 USDC', symbol: 'USDC', recipient: { address: OWNER_A, name: 'Alice' } },
})

const usdcApprove = (id: string): BatchAction => ({
  id,
  method: 'approve',
  call: 'approve',
  to: { address: USDC, name: 'USD Coin' },
  parameters: [
    { id: 'parameter-0', label: 'spender', value: { kind: 'party', party: { address: RECIPIENT } } },
    { id: 'parameter-1', label: 'amount', value: { kind: 'mono', text: '1500000000' } },
  ],
})

const BATCH_ACTION_KINDS = [nativeTransfer, usdcTransfer, usdcApprove]

const batchActions: BatchAction[] = Array.from({ length: 12 }, (_, index) =>
  BATCH_ACTION_KINDS[index % BATCH_ACTION_KINDS.length](String(index)),
)

/** A call whose arguments include an `address` and an `address[]`, beside one that stays text */
export const ADDRESS_ARGUMENT_ROWS: QueueTxRow[] = [
  { label: 'Method', value: { kind: 'code', method: 'setup' } },
  { id: 'parameter-0', label: 'fallbackHandler', value: { kind: 'party', party: { address: USDC, name: 'USD Coin' } } },
  {
    id: 'parameter-1',
    label: '_owners',
    value: {
      kind: 'parties',
      parties: [{ address: OWNER_A, name: 'Alice' }, { address: OWNER_B }, { address: OWNER_C, name: 'Carol' }],
    },
  },
  { id: 'parameter-2', label: '_threshold', value: { kind: 'mono', text: '2' } },
]

export const TYPE_SECTIONS: Record<Exclude<TypeSectionKind, TypeSectionKind.NONE>, TypeSectionProps> = {
  [TypeSectionKind.BATCH]: {
    kind: TypeSectionKind.BATCH,
    summary: '12 actions',
    rows: [
      {
        label: 'Call',
        value: {
          kind: 'code',
          method: 'multiSend',
          target: { address: MULTISEND, name: 'Safe: MultiSendCallOnly 1.4.1' },
        },
      },
      { label: 'Total value', value: { kind: 'text', text: '0.4 ETH' } },
    ],
    actions: { state: 'ready', items: batchActions },
  },
  [TypeSectionKind.SWAP_ORDER]: {
    kind: TypeSectionKind.SWAP_ORDER,
    status: { label: 'Open' },
    rows: [
      { label: 'Order', value: { kind: 'text', text: 'Limit sell order' } },
      { label: 'Limit price', value: { kind: 'text', text: '1 WETH = 3,000 USDC' } },
      { label: 'Expiry', value: { kind: 'text', text: 'Dec 2, 2026 - 4:00:00 PM' } },
      { label: 'Filled', value: { kind: 'text', text: '0 WETH → 0 USDC' } },
      { label: 'Order ID', value: { kind: 'mono', text: '0x5e2c…9a1f' } },
    ],
  },
  [TypeSectionKind.CONTRACT_CALL]: {
    kind: TypeSectionKind.CONTRACT_CALL,
    rows: [
      { label: 'Method', value: { kind: 'code', method: 'setApprovalForAll' } },
      { label: 'operator', value: { kind: 'party', party: { address: RECIPIENT } } },
      { label: 'approved', value: { kind: 'text', text: 'true' } },
    ],
  },
}

export const loadingModel: QueueTxDrawerModel = {
  ...baseModel,
  technical: { state: 'loading' },
  signatures: { ...baseModel.signatures, rows: [], loading: true, meta: undefined },
}

export const EXPANDED_SECTIONS: SectionsState = { mode: 'expanded', version: 0 }

const storyOpenLink = (
  <ExternalLink href="#original-transaction" className="text-sm font-medium">
    Open
  </ExternalLink>
)

/** The original transaction of a nested Safe approval, in each state the drawer shows */
export const storyNested: Record<'batch' | 'contractCall' | 'transfer' | 'loading' | 'error', NestedTxSlot> = {
  batch: {
    nested: {
      state: 'ready',
      section: {
        kind: TypeSectionKind.BATCH,
        summary: '2 actions',
        rows: [
          { label: 'Operation', value: { kind: 'badge', text: 'Delegate call', variant: 'outline' } },
          {
            label: 'Call',
            value: {
              kind: 'code',
              method: 'multiSend',
              target: { address: MULTISEND, name: 'Safe: MultiSendCallOnly 1.3.0' },
            },
          },
          { label: 'Total value', value: { kind: 'text', text: '0.00001 ETH' } },
        ],
        actions: { state: 'ready', items: batchActions.slice(0, 2) },
      },
      rows: [],
    },
    openLink: storyOpenLink,
  },
  contractCall: {
    nested: { state: 'ready', section: TYPE_SECTIONS[TypeSectionKind.CONTRACT_CALL], rows: [] },
    openLink: storyOpenLink,
  },
  transfer: {
    nested: {
      state: 'ready',
      section: { kind: TypeSectionKind.NONE },
      rows: [
        { label: 'To', value: { kind: 'party', party: { address: RECIPIENT } } },
        { label: 'Amount', value: { kind: 'token', amount: '0.0001 ETH' } },
      ],
    },
    openLink: storyOpenLink,
  },
  loading: { nested: { state: 'loading' } },
  error: { nested: { state: 'error' }, openLink: storyOpenLink },
}

export const nestedApprovalModel: QueueTxDrawerModel = {
  ...baseModel,
  header: { ...baseModel.header, title: 'Approve a nested Safe transaction' },
  summary: {
    ...baseModel.summary,
    rows: [
      { label: 'From', value: { kind: 'party', party: { address: SAFE_ADDRESS, name: 'Treasury' } } },
      {
        label: 'Hash',
        value: { kind: 'mono', text: '0x2fe4114ac80e239443d7a7936176128b63592fd92a24a21d1be8ba6eed83036a' },
      },
      { label: 'Network', value: { kind: 'network', name: 'Ethereum' } },
    ],
  },
}

const POLICY_GUARD: QueueTxParty = { address: '0xf72B9e66c1d76B30D1bAc9d06254125467DAD488', name: 'SafePolicyGuard' }
const POLICY_ROOT = '0x6e1c3a0f2d8b54c79e3a1f0d2c4b6a8e9f1d3c5b7a9e0f2d4c6b8a0e2f4d6c8b'

const contractData = (target: string, policy: string): QueueTxRow[] =>
  [
    ['target', target],
    ['selector', '0xa9059cbb'],
    ['operation', '0'],
    ['policy', policy],
    ['data', '0x0000000000000000000000000000000000000000000000000000000000000020'],
  ].map(([label, text]) => ({ id: `${target}-${label}`, label, value: { kind: 'mono', text } }))

/** The configurations of a policy change: a token allowlist that adds one recipient and drops another, and the fallback */
export const POLICY_CONFIGURATIONS: PolicyConfigurations = {
  state: 'ready',
  transfers: [
    {
      id: USDC,
      address: USDC,
      symbol: 'USDC',
      recipients: [
        { address: RECIPIENT, name: 'Payroll', change: 'added' },
        { address: OWNER_B, change: 'removed' },
      ],
      contractData: contractData(USDC, '0x0Bb4B6a4A3c5aF1D3e1b8E5f0E2C6b9A7d4C3e21'),
    },
  ],
  signerActions: [
    {
      id: 'multiSend',
      title: 'Batched transactions',
      description: 'MultiSendCallOnly',
      change: 'added',
      contractData: contractData(MULTISEND, '0x3D5c4b7e1A2f9E8d6C0b5A4e3F2d1C9b8A7e6D5c'),
    },
  ],
  everythingElse: [
    {
      id: 'fallback',
      title: 'Block everything else',
      description: 'Any address',
      change: 'added',
      contractData: contractData(ZERO_ADDRESS, '0x9a8B7c6D5e4F3a2B1c0D9e8F7a6B5c4D3e2F1a0B'),
    },
  ],
  otherConfigurations: [],
  removedConfigurations: [],
}

const methodRow = (method: string): QueueTxRow => ({ label: 'Method', value: { kind: 'code', method } })
const rootRow: QueueTxRow = { id: 'parameter-0', label: 'configureRoot', value: { kind: 'mono', text: POLICY_ROOT } }

const guardAction = (
  id: string,
  method: string,
  parameters: QueueTxRow[],
  policyConfigurations?: PolicyConfigurations,
): BatchAction => ({
  id,
  method,
  call: method,
  to: POLICY_GUARD,
  parameters,
  policyConfigurations,
})

/** The drawer's sections of the policy guard calls: one call, a request by root and a batch that edits the configurations */
export const POLICY_SECTIONS = {
  apply: {
    kind: TypeSectionKind.CONTRACT_CALL,
    rows: [methodRow('applyConfiguration')],
    policyConfigurations: POLICY_CONFIGURATIONS,
  },
  request: {
    kind: TypeSectionKind.CONTRACT_CALL,
    rows: [methodRow('requestConfiguration'), rootRow],
    policyConfigurations: POLICY_CONFIGURATIONS,
  },
  requestLoading: {
    kind: TypeSectionKind.CONTRACT_CALL,
    rows: [methodRow('requestConfiguration'), rootRow],
    policyConfigurations: { state: 'loading' },
  },
  edit: {
    kind: TypeSectionKind.BATCH,
    summary: '2 actions',
    rows: [{ label: 'Call', value: { kind: 'code', method: 'multiSend', target: { address: MULTISEND } } }],
    actions: {
      state: 'ready',
      items: [
        guardAction('0', 'invalidateRoot', [{ ...rootRow, label: 'root' }]),
        guardAction('1', 'requestConfiguration', [rootRow], POLICY_CONFIGURATIONS),
      ],
    },
  },
} satisfies Record<string, TypeSectionProps>
