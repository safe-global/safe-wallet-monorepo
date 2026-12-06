import { getPrimaryAction } from './actions'
import { getCounterpartyCell, getSummary, getSummaryHint } from './columns'
import {
  generateBatchActions,
  getAmountLabel,
  getTypeLabel,
  getWarnings,
  getSignerSummary,
  getExecutionReason,
  getCreatedAt,
  getCounterparty,
  getTransactionLabel,
  getRowAction,
  getStatusLabel,
  getAction,
  getOutstandingSigners,
  getConflicts,
  getScenario,
  getScenarioAccounts,
  TYPE_LABELS,
  getState,
  getPrimaryStatus,
  getRowState,
  getRowStatus,
  getStepsStatus,
  matchesFilter,
} from './model'

const proposal = (id: string) => getScenario('everyday').find((tx) => tx.id === id)!

describe('prototype queue state', () => {
  it('allows non-owners to review execution only after threshold is met at the current nonce', () => {
    expect(getAction(proposal('payroll-17'), 'member')).toBe('Review and execute')
  })
  it('allows a final signature and execution at the current nonce', () => {
    expect(getAction(proposal('treasury-42'), 'owner')).toBe('Review, sign and execute')
  })
  it('matches the Status filter to the row badge, with or without a wallet', () => {
    const tx = proposal('treasury-44')
    expect(matchesFilter(tx, 'waiting')).toBe(true)
    expect(matchesFilter(tx, 'sign')).toBe(false)
    expect(getRowStatus(proposal('payroll-17'))).toBe('ready')
  })
  it('names the same status for everyone, and turns it green only when you can sign', () => {
    const signing = proposal('treasury-42')
    expect(getRowState(signing, 'owner')).toEqual({ label: 'Signing', tone: 'success' })
    expect(getRowState(signing, 'guest')).toEqual({ label: 'Signing', tone: 'secondary' })
    expect(getRowState(proposal('treasury-44'), 'guest').label).toBe('Blocked by #42')
    expect(getRowState(proposal('payroll-17'), 'guest').label).toBe('Ready to execute')
    const unsigned = { ...signing, signers: [] }
    expect(getRowState(unsigned, 'guest').label).toBe('Ready to sign')
  })
  it('assigns actionable status first while preserving secondary waiting filters', () => {
    expect(getPrimaryStatus(proposal('payroll-17'), 'owner')).toBe('ready')
    expect(getPrimaryStatus(proposal('treasury-42'), 'owner')).toBe('sign')
    expect(getPrimaryStatus(proposal('treasury-44'), 'owner')).toBe('sign')
    expect(getPrimaryStatus(proposal('treasury-43'), 'owner')).toBe('waiting')
    expect(getPrimaryStatus(proposal('grants-8'), 'owner')).toBe('awaiting')
    expect(getPrimaryStatus(proposal('treasury-44'), 'member')).toBe('waiting')
    expect(getPrimaryStatus(proposal('treasury-42'), 'member')).toBe('awaiting')
  })
  it('does not offer execution or signing for a consumed nonce', () => {
    expect(getState({ ...proposal('payroll-17'), nonce: 16 })).toMatchObject({ ready: false, canSign: false })
  })
  it('finds conflicts within a Safe and nonce before presentation filtering', () => {
    const all = getScenario('conflict')
    expect(getConflicts(proposal('treasury-42'), all).map((tx) => tx.id)).toEqual(['treasury-42-swap'])
    expect(getConflicts(proposal('payroll-17'), all)).toEqual([])
  })
  it('counts only current-owner confirmations and lists outstanding owners', () => {
    const tx = { ...proposal('treasury-42'), signers: ['Ana', 'Former owner'] }
    expect(getState(tx)).toMatchObject({ missing: 2, ready: false, finalSignature: false })
    expect(getOutstandingSigners(tx)).toEqual(['Dev', 'Max', 'Jonas', 'Lena'])
  })
  it('requires eligibility and current ownership to offer a signature', () => {
    expect(getState({ ...proposal('treasury-42'), eligible: false }).canSign).toBe(false)
    expect(getState({ ...proposal('grants-8'), eligible: true }).canSign).toBe(false)
    expect(getState(proposal('treasury-42'), 'member').canSign).toBe(false)
  })
  it('generates numbered batch actions and seeds a four-way conflict with a 46-action batch', () => {
    const actions = generateBatchActions(46)
    expect(actions).toHaveLength(46)
    expect(actions[0]).toEqual({ method: 'transfer', to: 'Supplier 1 · 0x0001…0001', value: '250 USDC' })
    expect(actions[4].method).toBe('approve')
    const items = getScenario('conflict-heavy')
    const treasury42 = items.filter((tx) => tx.account === 'treasury' && tx.nonce === 42)
    expect(treasury42).toHaveLength(4)
    expect(treasury42.every((tx) => getState(tx).missing === 0)).toBe(true)
    const batch = items.find((tx) => tx.id === 'treasury-42-batch')!.kind
    expect(batch.type === 'batch' && batch.actions).toHaveLength(46)
  })
  it('labels the row action and status from one source', () => {
    expect([getRowAction(proposal('payroll-17'), 'owner'), getStatusLabel(proposal('payroll-17'), 'owner')]).toEqual([
      'Execute',
      'Ready to execute',
    ])
    expect([getRowAction(proposal('treasury-42'), 'owner'), getStatusLabel(proposal('treasury-42'), 'owner')]).toEqual([
      'Sign',
      'Ready to sign',
    ])
    expect(getStatusLabel(proposal('treasury-44'), 'owner')).toBe('Blocked by #42')
    expect([getRowAction(proposal('grants-8'), 'owner'), getStatusLabel(proposal('grants-8'), 'owner')]).toEqual([
      'Review',
      'Waiting on others',
    ])
  })
  it('labels transactions by type and counterparty instead of a free-text title', () => {
    const heavy = (id: string) => getScenario('conflict-heavy').find((tx) => tx.id === id)!
    const swap = getScenario('conflict').find((tx) => tx.id === 'treasury-42-swap')!
    expect([getTransactionLabel(proposal('treasury-42')), getAmountLabel(proposal('treasury-42'))]).toEqual([
      'Send to Globex Payroll',
      '48.5 ETH · $155,200',
    ])
    expect(getTransactionLabel(proposal('treasury-42'), true)).toBe('Sent to Globex Payroll')
    expect([getTransactionLabel(proposal('payroll-17')), getAmountLabel(proposal('payroll-17'))]).toEqual([
      'Batch · 14 actions',
      '14 actions · 32,400 USDC',
    ])
    expect(getAmountLabel(heavy('treasury-42-batch'))).toBe('46 actions')
    expect([getTransactionLabel(proposal('treasury-43')), getAmountLabel(proposal('treasury-43'))]).toEqual([
      'Add signer Priya',
      'New signer: Priya',
    ])
    expect(getTransactionLabel(heavy('treasury-42-threshold'))).toBe('Change threshold to 2')
    expect([getTransactionLabel(swap), getAmountLabel(swap)]).toEqual(['Swap USDC → ETH', '200,000 USDC → 62.4 ETH'])
    expect(getTransactionLabel({ ...proposal('treasury-42'), kind: { type: 'rejection' } })).toBe('On-chain rejection')
  })
  it('labels settings changes as settings changes with the specific change', () => {
    expect([getTypeLabel(proposal('treasury-43')), getAmountLabel(proposal('treasury-43'))]).toEqual([
      'Settings',
      'New signer: Priya',
    ])
    const threshold = getScenario('conflict-heavy').find((tx) => tx.id === 'treasury-42-threshold')!
    expect([getTypeLabel(threshold), getAmountLabel(threshold)]).toEqual(['Settings', 'Threshold 3 → 2'])
  })
  describe('realistic scenario', () => {
    const real = (id: string) => getScenario('realistic').find((tx) => tx.id === id)!
    it.each([
      ['treasury-45', 'Bridge', 'Bridge ETH to Unknown network', '0.04 ETH → Unknown network', ['unknownNetwork']],
      ['treasury-46', 'Contract', 'Call execute on Uniswap Universal Router', 'execute · Uniswap Universal Router', []],
      ['treasury-48', 'Settings', 'Enable module Zodiac Roles', 'Enable module: Zodiac Roles', ['policyChange']],
      ['payroll-19', 'Batch', 'Batch · 2 actions', '2 actions', []],
      ['payroll-20', 'Nested', 'Approve #44 on Treasury Main', 'Approves #44 on Treasury Main', []],
      ['grants-9', 'Swap', 'Swap ARB → USDC', '10,000 ARB → 7,950 USDC · Limit', ['expired']],
      ['grants-10', 'Send', 'Send to this Safe', '0.1 ETH · $320 · to this Safe', ['toSelf']],
    ])('labels %s as %s', (id, type, label, line, warnings) => {
      const tx = real(id)
      expect([getTypeLabel(tx), getTransactionLabel(tx), getAmountLabel(tx), getWarnings(tx)]).toEqual([
        type,
        label,
        line,
        warnings,
      ])
    })
    it('keeps the everyday queue and adds competing sends and an unsigned proposal', () => {
      const items = getScenario('realistic')
      expect(items.length).toBe(getScenario('everyday').length + 13)
      expect(getConflicts(real('treasury-47'), items).map((tx) => tx.id)).toEqual(['treasury-47-alt'])
      expect(real('grants-11')).toMatchObject({ signers: [], proposedBy: expect.stringContaining('Proposer') })
    })
    it('has contract calls from a Safe App, to a long unverified name, and to a contract with a logo', () => {
      expect(real('grants-12')).toMatchObject({ app: { name: 'CoW Swap' }, kind: { method: 'setPreSignature' } })
      expect(getCounterpartyCell(real('grants-13'))).toMatchObject({
        name: 'InitializableImmutableAdminUpgradeabilityProxy',
        tone: 'warning',
        contract: true,
        logo: undefined,
      })
      expect(getCounterpartyCell(real('grants-14'))).toMatchObject({
        name: 'Aave v3 UNI',
        contract: true,
        logo: expect.stringContaining('/tokens/logos/'),
      })
    })
    it('warns only on a delegate call to an untrusted target', () => {
      const tx = real('payroll-19')
      expect(getWarnings({ ...tx, kind: { ...tx.kind, delegateCall: 'untrusted' } as typeof tx.kind })).toEqual([
        'delegateCall',
      ])
    })
    it('flags an unverified contract', () => {
      const tx = real('treasury-46')
      expect(getWarnings({ ...tx, kind: { ...tx.kind, verified: false } as typeof tx.kind })).toEqual([
        'unverifiedContract',
      ])
    })
  })
  it('names who still needs to sign', () => {
    expect(getSignerSummary(proposal('treasury-44'), 'owner')).toBe('2 more from you, Max, Jonas, Lena')
    expect(getSignerSummary(proposal('treasury-44'), 'member')).toBe('2 more from Dev, Max, Jonas, Lena')
    expect(getSignerSummary(proposal('treasury-43'), 'owner')).toBe('Threshold met')
  })
  it('explains in plain language whether a transaction can execute', () => {
    const items = getScenario('everyday')
    expect(getExecutionReason(proposal('treasury-44'), 'owner', items)).toBe(
      'Blocked by #42. Earlier transactions must execute first. You can still sign now.',
    )
    expect(getExecutionReason(proposal('treasury-42'), 'owner', items)).toBe(
      'Needs 1 more signature, including yours. It can execute once the threshold is reached.',
    )
    expect(getExecutionReason(proposal('grants-8'), 'owner', items)).toBe(
      'Needs 1 more signature from other signers before it can execute.',
    )
    const conflict = getScenario('conflict-heavy')
    expect(
      getExecutionReason(
        conflict.find((tx) => tx.id === 'treasury-42')!,
        'owner',
        conflict,
      ),
    ).toBe('All signatures are in and #42 is next, so it can execute now. Executing it cancels 3 competing proposals.')
  })
  it('derives a full timestamp from the fixture age', () => {
    const now = Date.UTC(2026, 9, 14, 12)
    expect(getCreatedAt(proposal('treasury-42'), now)).toBe(now - 3 * 86_400_000)
    expect(getCreatedAt(proposal('payroll-17'), now)).toBe(now - 5 * 3_600_000)
    expect(getCreatedAt({ ...proposal('payroll-17'), age: 'Just now' }, now)).toBe(now)
  })
  it('names the counterparty only for types that have one', () => {
    const real = (id: string) => getScenario('realistic').find((tx) => tx.id === id)!
    expect(getCounterparty(proposal('treasury-42'))).toEqual({ label: 'To', value: 'Globex Payroll' })
    expect(getCounterparty(real('grants-10'))).toEqual({ label: 'To', value: 'This Safe account' })
    expect(getCounterparty(real('treasury-46'))).toEqual({ label: 'Contract', value: 'Uniswap Universal Router' })
    expect(getCounterparty(real('payroll-19'))).toEqual({ label: 'Contract', value: 'MultiSendCallOnly' })
    expect(getCounterparty(real('treasury-45'))).toEqual({ label: 'To', value: 'Unknown network' })
    expect(getCounterparty(real('payroll-20'))).toEqual({ label: 'Parent Safe', value: 'Treasury Main' })
    expect(getCounterparty(real('grants-9'))).toBeUndefined()
    expect(getCounterparty(proposal('treasury-43'))).toBeUndefined()
  })
})

describe('next steps status', () => {
  it('labels a row you can sign behind an earlier nonce as Sign ahead, with the nonce it executes after', () => {
    expect(getStepsStatus(proposal('treasury-44'), 'owner')).toEqual({
      label: 'Sign ahead',
      tone: 'success',
      after: 42,
    })
  })

  it('does not add an after nonce to the next nonce', () => {
    expect(getStepsStatus(proposal('treasury-42'), 'owner').after).toBeUndefined()
  })

  it('labels a fully signed row behind an earlier nonce as blocked', () => {
    expect(getStepsStatus(proposal('treasury-43'), 'owner')).toEqual({
      label: 'Blocked by #42',
      tone: 'warning',
      after: undefined,
    })
  })
})

// Behaviour taken from the production queue (#9178), so the preview reads the same as the build
describe('matches the production queue', () => {
  const twenty = getScenario('20-safes')
  const byKind = (match: (tx: (typeof twenty)[number]) => boolean) => twenty.find(match)!

  it('shows an expired order as Expired, with nothing to sign or execute', () => {
    const tx = byKind((item) => item.kind.type === 'swap' && !!item.kind.expired)
    const state = getState(tx, 'owner')
    expect(state.expired).toBe(true)
    expect(state.canSign).toBe(false)
    expect(state.ready).toBe(false)
    expect(getRowState(tx, 'owner').label).toBe('Expired')
    expect(getStepsStatus(tx, 'owner').label).toBe('Expired')
    expect(getStatusLabel(tx, 'owner')).toBe('Expired')
    expect(getExecutionReason(tx, 'owner', twenty)).toMatch(/^The order expired/)
    expect(getPrimaryAction(tx, twenty, 'owner', [], 'row')).toMatchObject({ kind: 'review', label: 'Review' })
  })

  it('names staking transactions as production does, through Kiln', () => {
    const stake = byKind((item) => item.kind.type === 'staking' && item.kind.action === 'stake')
    const exit = byKind((item) => item.kind.type === 'staking' && item.kind.action === 'withdrawRequest')
    const claim = byKind((item) => item.kind.type === 'staking' && item.kind.action === 'claim')
    expect([stake, exit, claim].map(getTypeLabel)).toEqual(['Stake', 'Withdraw request', 'Claim'])
    expect(getSummary(exit)).toBe('3 validators')
    expect(getSummary(stake)).toBe('64 ETH')
    expect(getCounterpartyCell(claim).name).toBe('Kiln')
  })

  it('describes the settings changes production names', () => {
    const labels = twenty.filter((tx) => tx.kind.type === 'settings').map((tx) => getTransactionLabel(tx))
    expect(labels).toEqual(
      expect.arrayContaining(['Replace signer Max with Lena', 'Disable module AllowanceModule', 'Remove guard']),
    )
  })

  it('says Unknown method when the call data is not decoded', () => {
    const tx = byKind((item) => item.kind.type === 'contract' && item.kind.method === '')
    expect(getSummary(tx)).toBe('Unknown method')
    expect(getTransactionLabel(tx)).toBe('Call an unknown method on Unverified contract')
  })

  it('names the protocol for swaps and bridges', () => {
    expect(getCounterpartyCell(byKind((item) => item.kind.type === 'swap')).name).toBe('CoW Protocol')
    expect(getCounterpartyCell(byKind((item) => item.kind.type === 'bridge')).name).toBe('LI.FI')
  })

  it('leaves the parent nonce out of a nested row, which the list response does not carry', () => {
    const tx = byKind((item) => item.kind.type === 'nested')
    expect(getSummary(tx)).toBe('Approves a transaction')
    expect(getSummaryHint(tx)).not.toMatch(/#\d/)
  })
})

describe('8 Safes, every type', () => {
  it('has 19 transactions on all 8 Safes, with every type label', () => {
    const items = getScenario('8-safes-all-types')
    expect(items).toHaveLength(19)
    expect(new Set(items.map((tx) => tx.account)).size).toBe(getScenarioAccounts('8-safes-all-types').length)
    expect(getScenarioAccounts('8-safes-all-types')).toHaveLength(8)
    expect(new Set(items.map(getTypeLabel))).toEqual(new Set(TYPE_LABELS))
    expect(new Set(items.map((tx) => tx.id)).size).toBe(19)
  })
})

describe('risky calls', () => {
  const items = getScenario('risky-calls')
  const row = (id: string) => items.find((tx) => tx.id === id)!

  it('never calls a delegate call with transfer call data a transfer', () => {
    const tx = row('legal-6')
    expect([getTypeLabel(tx), getSummary(tx), getWarnings(tx)]).toEqual([
      'Delegate call',
      'Runs transfer()',
      ['delegateCall', 'unverifiedContract'],
    ])
    expect(getCounterpartyCell(tx)).toMatchObject({ detail: 'Delegate call', tone: 'warning' })
  })

  it('warns on a batch that changes signers, and on any settings change', () => {
    const batch = row('legal-7')
    expect([getSummary(batch), getWarnings(batch)]).toEqual(['2 actions · Adds a signer', ['policyChange']])
    expect(getCounterpartyCell(batch)).toMatchObject({ detail: 'Delegate call', tone: 'warning' })
    expect(getWarnings(row('grants-8'))).toEqual(['policyChange'])
    expect(getWarnings(row('treasury-43'))).toEqual([])
  })
})
