import type { ReactElement } from 'react'
import Identicon from '@safe-global/views/components/common/Identicon'
import { Button } from '@safe-global/views/components/ui/button'
import RowActionsMenuView from '@safe-global/views/features/spaces/components/SpaceQueue/RowActionsMenuView'
import PartyIdentity from './components/PartyIdentity/PartyIdentity'
import PartyInline from './components/PartyInline/PartyInline'
import type { RenderParty } from './components/RowValue/RowValue'
import type { QueueTxDrawerModel, QueueTxParty, QueueTxSecurity, QueueTxSecurityIssue, SectionsState } from './types'
import { TypeSectionKind, type BatchAction, type TypeSectionProps } from './variants/types'

const noop = () => {}

export const SAFE_ADDRESS = '0xfF4d10D0FeA34148Daeee39269cF1055A4c0e3E8'
const RECIPIENT = '0x11FfE7cba8C57D57f91942c99a15F97614A0A365'
const OWNER_A = '0x295CF4F5cA849D5AeE2bc9588759C669B4a13006'
const OWNER_B = '0x283eCAf60dbB3Df501C5E4f1eD19DAfc6B4a8997'
const OWNER_C = '0x8A12D7493d0d4470e117C36Eb7dD95B6AaC66F84'
const MULTISEND = '0x85dCB0430c57C097783eF5a71f42CB59a41272b0'
const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'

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
  technical: {
    state: 'ready',
    method: 'transfer',
    data: [
      { label: 'To', value: USDC, mono: true },
      { label: 'Value', value: '0', mono: true },
      {
        label: 'Data',
        value: '0xa9059cbb00000000000000000000000011ffe7cba8c57d57f91942c99a15f97614a0a365',
        mono: true,
      },
      { label: 'Operation', value: '0 (call)' },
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
  },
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
  transfer: { amount: '0.1 ETH', recipient: { address: RECIPIENT } },
})

const usdcTransfer = (id: string): BatchAction => ({
  id,
  method: 'transfer',
  to: { address: USDC, name: 'USD Coin' },
  value: { kind: 'text', text: '0 ETH' },
  parameters: [
    { id: 'parameter-0', label: 'to', value: { kind: 'mono', text: OWNER_A } },
    { id: 'parameter-1', label: 'value', value: { kind: 'mono', text: '1500000000' } },
  ],
  transfer: { amount: '1,500 USDC', recipient: { address: OWNER_A, name: 'Alice' } },
})

const usdcApprove = (id: string): BatchAction => ({
  id,
  method: 'approve',
  to: { address: USDC, name: 'USD Coin' },
  value: { kind: 'text', text: '0 ETH' },
  parameters: [
    { id: 'parameter-0', label: 'spender', value: { kind: 'mono', text: RECIPIENT } },
    { id: 'parameter-1', label: 'amount', value: { kind: 'mono', text: '1500000000' } },
  ],
})

/** A call with many arguments, as a Safe's execTransaction has */
const execTransaction = (id: string): BatchAction => ({
  id,
  method: 'execTransaction',
  to: { address: SAFE_ADDRESS, name: 'Nested Safe' },
  value: { kind: 'text', text: '0 ETH' },
  parameters: [
    'to',
    'value',
    'data',
    'operation',
    'safeTxGas',
    'baseGas',
    'gasPrice',
    'gasToken',
    'refundReceiver',
    'signatures',
  ].map((label, index) => ({
    id: `parameter-${index}`,
    label,
    value: { kind: 'mono', text: index % 2 ? '0' : RECIPIENT },
  })),
})

const BATCH_ACTION_KINDS = [nativeTransfer, usdcTransfer, usdcApprove]

const batchActions: BatchAction[] = [
  ...Array.from({ length: 11 }, (_, index) => BATCH_ACTION_KINDS[index % BATCH_ACTION_KINDS.length](String(index))),
  execTransaction('11'),
]

export const TYPE_SECTIONS: Record<Exclude<TypeSectionKind, TypeSectionKind.NONE>, TypeSectionProps> = {
  [TypeSectionKind.BATCH]: {
    kind: TypeSectionKind.BATCH,
    summary: '12 actions',
    rows: [
      { label: 'Via', value: { kind: 'party', party: { address: MULTISEND, name: 'MultiSendCallOnly' } } },
      { label: 'Total value', value: { kind: 'text', text: '0.4 ETH' } },
    ],
    actions: { state: 'ready', items: batchActions },
  },
  [TypeSectionKind.SWAP_ORDER]: {
    kind: TypeSectionKind.SWAP_ORDER,
    expired: false,
    rows: [
      { label: 'Order', value: { kind: 'text', text: 'Limit sell order' } },
      { label: 'Limit price', value: { kind: 'text', text: '1 WETH = 3,000 USDC' } },
      { label: 'Expiry', value: { kind: 'text', text: 'Dec 2, 2026 - 4:00:00 PM' } },
      { label: 'Filled', value: { kind: 'unavailable' } },
      { label: 'Surplus', value: { kind: 'unavailable' } },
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
