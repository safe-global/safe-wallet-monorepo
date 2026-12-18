import { render, renderWithUserEvent, screen, within } from '@/tests/test-utils'
import QueueTxDrawer, {
  QueueTxDrawerContent,
  QueueTxDrawerLoadError,
  QueueTxDrawerLoading,
  type QueueTxDrawerContentProps,
} from '../QueueTxDrawer'
import {
  baseModel,
  conflictsModel,
  DEFAULT_SECTIONS,
  loadingModel,
  renderStoryParty,
  SAFE_ADDRESS,
  SECURITY_ISSUES,
  storyNested,
  storySlots,
  TYPE_SECTIONS,
} from '../storyData'
import type { QueueTxDrawerModel, QueueTxNotify, SectionsState } from '../types'
import { TypeSectionKind } from '../variants/types'

const renderContent = (
  model: QueueTxDrawerModel,
  overrides: Partial<QueueTxDrawerContentProps> = {},
  sections: SectionsState = DEFAULT_SECTIONS,
) => {
  const props: QueueTxDrawerContentProps = {
    model,
    slots: {
      security: { simulation: <span>Simulate</span>, verdict: { state: 'notRun', label: 'Not run yet' } },
      primary: <button>Sign</button>,
      menu: <button>More actions</button>,
    },
    navigation: { onPrevious: jest.fn(), onNext: jest.fn(), hasPrevious: true, hasNext: false, position: '3 of 3' },
    sections,
    onToggleSections: jest.fn(),
    renderParty: renderStoryParty,
    linkCopied: false,
    onCopyLink: jest.fn(),
    ...overrides,
  }
  return {
    ...renderWithUserEvent(
      <QueueTxDrawer open onClose={jest.fn()} ariaLabel="Transaction #42">
        <QueueTxDrawerContent {...props} />
      </QueueTxDrawer>,
    ),
    props,
  }
}

const sectionTitles = () =>
  [
    'Note',
    'Summary',
    'Security',
    'Batch',
    'Swap order',
    'Contract call',
    'Policy configurations',
    'Original transaction',
    'Transaction data',
  ].filter((title) => screen.queryByRole('button', { name: new RegExp(`^${title}`) }))

describe('QueueTxDrawerContent', () => {
  it('shows only the sections a plain transfer has', () => {
    renderContent(baseModel)

    expect(sectionTitles()).toEqual(['Summary', 'Security', 'Transaction data'])
  })

  it('puts the note first when the transaction has one, and has no Conflicts section', () => {
    renderContent(conflictsModel)

    expect(sectionTitles()).toEqual(['Note', 'Summary', 'Security', 'Transaction data'])
  })

  it('shows what it waits on and competes with in Summary, under its nonce', () => {
    renderContent(conflictsModel)

    expect(screen.getByText('Blocked by #40')).toBeVisible()
    expect(screen.getByText('Conflict')).toBeVisible()
    expect(screen.getByText('Reject #42')).toBeVisible()
    expect(screen.getByText('Also at #42 · only one can execute')).toBeVisible()
  })

  it('says a signer can sign ahead of the transaction it runs after', () => {
    const runsAfter = { ...conflictsModel.conflicts.runsAfter!, blocked: false }
    renderContent({ ...conflictsModel, conflicts: { ...conflictsModel.conflicts, runsAfter } })

    expect(screen.getByText('Runs after #40')).toBeVisible()
  })

  it('shows the worst blocking finding in a banner that opens Security', async () => {
    const { user } = renderContent({
      ...baseModel,
      issues: [
        SECURITY_ISSUES.untrusted,
        SECURITY_ISSUES.delegate,
        SECURITY_ISSUES.trustedDelegate,
        SECURITY_ISSUES.toSelf,
      ],
      securityOpen: true,
    })
    const security = () => screen.getByRole('button', { name: /^Security/ })

    const banner = screen.getByTestId('queue-tx-security-banner')
    expect(banner).toHaveTextContent(/^Untrusted transaction\s*· \+1 more/)
    expect(security()).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('2 issues')).toBeInTheDocument()
    expect(screen.getByText('Delegate call')).toBeVisible()
    expect(screen.getByRole('link', { name: /^Learn more/ })).toHaveAttribute('href', 'https://help.safe.global')

    await user.click(security())
    await user.click(banner)

    expect(security()).toHaveAttribute('aria-expanded', 'true')
  })

  it('keeps Security closed for warnings, and opens it once a critical finding arrives', () => {
    const warning = { ...baseModel, issues: [SECURITY_ISSUES.delegate], securityOpen: false }
    const { rerender, props } = renderContent(warning)
    const security = () => screen.getByRole('button', { name: /^Security/ })
    expect(security()).toHaveAttribute('aria-expanded', 'false')

    const critical = { ...baseModel, issues: [SECURITY_ISSUES.untrusted, SECURITY_ISSUES.delegate], securityOpen: true }
    rerender(
      <QueueTxDrawer open onClose={jest.fn()} ariaLabel="Transaction #42">
        <QueueTxDrawerContent {...props} model={critical} />
      </QueueTxDrawer>,
    )

    expect(security()).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows no banner for info alone, and tags the row it is about', () => {
    renderContent({ ...baseModel, issues: [SECURITY_ISSUES.toSelf] })

    expect(screen.queryByTestId('queue-tx-security-banner')).not.toBeInTheDocument()
    expect(screen.getByText('This Safe')).toBeVisible()
  })

  it.each([
    [TypeSectionKind.BATCH, 'Batch'],
    [TypeSectionKind.SWAP_ORDER, 'Swap order'],
    [TypeSectionKind.CONTRACT_CALL, 'Contract call'],
  ] as const)('shows the %s section after Security', (kind, title) => {
    renderContent({ ...baseModel, typeSection: TYPE_SECTIONS[kind] })

    expect(sectionTitles()).toEqual(['Summary', 'Security', title, 'Transaction data'])
  })

  it('shows the policy configurations, open, in place of the type section when the app passes them', () => {
    renderContent(
      { ...baseModel, typeSection: TYPE_SECTIONS[TypeSectionKind.CONTRACT_CALL] },
      { slots: { ...storySlots, policyConfigurations: <p>Rule 1 of 1</p> } },
    )

    expect(sectionTitles()).toEqual(['Summary', 'Security', 'Policy configurations', 'Transaction data'])
    expect(screen.getByText('Rule 1 of 1')).toBeVisible()
  })

  it('lets the long addresses of the policy configurations wrap inside the drawer', () => {
    renderContent(baseModel, { slots: { ...storySlots, policyConfigurations: <p>Rule 1 of 1</p> } })

    expect(screen.getByText('Rule 1 of 1').parentElement).toHaveClass('wrap-anywhere')
  })

  it('starts with Note and Summary open and every other section closed', () => {
    renderContent(conflictsModel)

    expect(screen.getByRole('button', { name: /^Summary/ })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('To')).toBeVisible()
    expect(screen.getByText('Monthly payroll for the design contractors.')).toBeVisible()
    expect(screen.getByRole('button', { name: /^Security/ })).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes Summary too on "Collapse all"', () => {
    renderContent(conflictsModel, {}, { mode: 'collapsed', version: 1 })

    expect(screen.getByRole('button', { name: /^Summary/ })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('To')).not.toBeInTheDocument()
  })

  it("shows the queue row's fields in full: from, to, amount, network, nonce and time", () => {
    renderContent(baseModel)

    for (const label of ['From', 'To', 'Amount', 'Network', 'Nonce', 'Created']) {
      expect(screen.getByText(label)).toBeVisible()
    }
    expect(screen.getByText(SAFE_ADDRESS)).toBeVisible()
  })

  it('leaves Summary out when it has nothing to show', () => {
    renderContent({ ...baseModel, summary: { rows: [] } })

    expect(sectionTitles()).toEqual(['Security', 'Transaction data'])
  })

  it('opens every section on "Expand all"', () => {
    renderContent(conflictsModel, {}, { mode: 'expanded', version: 1 })

    expect(screen.getByText('Monthly payroll for the design contractors.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Collapse all sections' })).toBeInTheDocument()
  })

  it('asks the app to toggle every section', async () => {
    const { user, props } = renderContent(baseModel)

    await user.click(screen.getByRole('button', { name: 'Expand all sections' }))

    expect(props.onToggleSections).toHaveBeenCalled()
  })

  it('shows the queue alerts first', () => {
    renderContent({
      ...baseModel,
      alerts: [{ id: 'expired', tone: 'warning', title: 'Order expired' }],
    })

    expect(screen.getByText('Order expired')).toBeInTheDocument()
  })

  it('offers a retry when the details failed to load', async () => {
    const onRetry = jest.fn()
    const { user } = renderContent({ ...loadingModel, detailsError: { onRetry } })

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(onRetry).toHaveBeenCalled()
  })

  it('shows no Safenet row in the security checks', () => {
    renderContent(baseModel, {}, { mode: 'expanded', version: 1 })

    expect(screen.getByText('Simulation')).toBeInTheDocument()
    expect(screen.queryByText(/safenet/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Safenet' })).not.toBeInTheDocument()
  })

  it('puts the main action first and the menu beside it', () => {
    renderContent(baseModel)

    expect(screen.getByRole('button', { name: 'Sign' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More actions' })).toBeInTheDocument()
  })

  it('lists who signed and who still has to', () => {
    renderContent(baseModel)

    expect(screen.getByText('1/2')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Notify Carol' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^mailto:/),
    )
  })

  it('copies the transaction link from the share button', async () => {
    const { user, props } = renderContent(baseModel)

    await user.click(screen.getByRole('button', { name: 'Share transaction link' }))

    expect(props.onCopyLink).toHaveBeenCalled()
  })

  it('offers a retry in Transaction data when it failed to load', async () => {
    const onRetry = jest.fn()
    const { user } = renderContent(
      { ...baseModel, technical: { state: 'error', onRetry } },
      {},
      { mode: 'expanded', version: 1 },
    )

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(onRetry).toHaveBeenCalled()
  })

  it('shows To in Transaction data with its name, copy button and explorer link, and a zero GasToken as text', () => {
    renderContent(baseModel, {}, { mode: 'expanded', version: 1 })

    const data = screen.getByRole('tabpanel', { name: 'Data' })

    expect(within(data).getByText('USD Coin')).toBeInTheDocument()
    expect(within(data).getAllByRole('button', { name: 'Copy address' })).toHaveLength(1)
    expect(within(data).getAllByRole('link', { name: 'View on Etherscan' })).toHaveLength(1)
  })

  it('shows the security verdict in the Security header', () => {
    renderContent(baseModel, {
      slots: {
        ...storySlots,
        security: { ...storySlots.security, verdict: { state: 'partial', label: '1 of 2 passed' } },
      },
    })

    expect(screen.getByText('1 of 2 passed')).toBeInTheDocument()
  })

  it('shows the batch actions loading, then failing to load', () => {
    const batch = { kind: TypeSectionKind.BATCH as const, summary: '12 actions', rows: [] }
    const expanded = { mode: 'expanded' as const, version: 1 }
    const { unmount } = renderContent(
      { ...baseModel, typeSection: { ...batch, actions: { state: 'loading' } } },
      {},
      expanded,
    )
    expect(screen.getByLabelText('Loading actions')).toBeInTheDocument()
    unmount()

    renderContent({ ...baseModel, typeSection: { ...batch, actions: { state: 'error' } } }, {}, expanded)
    expect(screen.getByText("The actions couldn't load.")).toBeInTheDocument()
  })

  it('shows a Value row only for the batch actions that send a value', async () => {
    const to = { address: SAFE_ADDRESS }
    const items = [
      { id: '0', method: 'changeMasterCopy', to, parameters: [] },
      { id: '1', method: 'Native transfer', to, value: { kind: 'text' as const, text: '1 ETH' }, parameters: [] },
    ]
    const batch = { kind: TypeSectionKind.BATCH as const, summary: '2 actions', rows: [] }
    const { user } = renderContent(
      { ...baseModel, technical: { state: 'loading' }, typeSection: { ...batch, actions: { state: 'ready', items } } },
      {},
      { mode: 'expanded', version: 1 },
    )

    const noValue = screen.getByRole('button', { name: /changeMasterCopy/ })
    await user.click(noValue)
    expect(noValue).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByText('Value')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Native transfer/ }))
    expect(screen.getByText('Value')).toBeInTheDocument()
    expect(screen.getByText('1 ETH')).toBeInTheDocument()
  })

  it("shows a nested Safe transaction's original transaction open, after Security", () => {
    renderContent(baseModel, { slots: { security: storySlots.security, nested: storyNested.transfer } })

    expect(sectionTitles()).toEqual(['Summary', 'Security', 'Original transaction', 'Transaction data'])
    expect(screen.getByText('0.0001 ETH')).toBeVisible()
    expect(screen.getByRole('link', { name: /Open/ })).toBeInTheDocument()
  })

  it("shows a batch original transaction with the drawer's Batch section, under its own title", () => {
    renderContent(baseModel, { slots: { security: storySlots.security, nested: storyNested.batch } })

    expect(sectionTitles()).toEqual(['Summary', 'Security', 'Original transaction', 'Transaction data'])
    expect(screen.queryByRole('button', { name: /^Batch/ })).not.toBeInTheDocument()
    expect(screen.getByText('2 actions')).toBeVisible()
    expect(screen.getByText('Delegate call')).toBeVisible()
    expect(screen.getByText('All actions')).toBeVisible()
  })

  it.each([
    ['loading', 'Loading the original transaction'],
    ['error', "The original transaction couldn't load."],
  ] as const)('says when the original transaction is %s', (state, text) => {
    renderContent(baseModel, { slots: { security: storySlots.security, nested: storyNested[state] } })

    expect(screen.queryByLabelText(text) ?? screen.getByText(text)).toBeInTheDocument()
  })

  it('closes the original transaction on "Collapse all"', () => {
    renderContent(
      baseModel,
      { slots: { security: storySlots.security, nested: storyNested.batch } },
      { mode: 'collapsed', version: 1 },
    )

    expect(screen.getByRole('button', { name: /^Original transaction/ })).toHaveAttribute('aria-expanded', 'false')
  })

  it('shows the footer hint', () => {
    renderContent(baseModel)

    expect(screen.getByText('Yours is the last signature. You can execute right after.')).toBeInTheDocument()
  })

  it('titles the header with what the transaction does, then names the Safe and its network', () => {
    renderContent(baseModel)

    const dialog = screen.getByRole('dialog', { name: 'Transaction #42' })
    expect(within(dialog).getByRole('heading', { name: 'Send 2,500 USDC' })).toBeInTheDocument()
    expect(within(dialog).getByText('Treasury · Ethereum')).toBeInTheDocument()
    expect(within(dialog).getByText('3 of 3')).toBeInTheDocument()
  })

  it('shows the type icon in the header, and the Safe identicon without one', () => {
    const { unmount, props } = renderContent(baseModel)
    expect(screen.queryByTestId('queue-tx-type-icon')).not.toBeInTheDocument()
    unmount()

    renderContent(baseModel, { slots: { ...props.slots, typeIcon: <svg data-testid="send-icon" /> } })
    expect(within(screen.getByTestId('queue-tx-type-icon')).getByTestId('send-icon')).toBeInTheDocument()
  })
})

describe('QueueTxDrawer', () => {
  it('renders nothing while closed', () => {
    render(
      <QueueTxDrawer open={false} onClose={jest.fn()}>
        <span>Content</span>
      </QueueTxDrawer>,
    )

    expect(screen.queryByText('Content')).not.toBeInTheDocument()
  })
})

describe('QueueTxDrawerLoading', () => {
  it('shows skeletons in place of the transaction', () => {
    render(
      <QueueTxDrawer open onClose={jest.fn()} ariaLabel="Transaction details">
        <QueueTxDrawerLoading />
      </QueueTxDrawer>,
    )

    expect(screen.getByText('Transaction details')).toBeInTheDocument()
    expect(screen.getByLabelText('Loading transaction')).toBeInTheDocument()
  })
})

describe('QueueTxDrawerLoadError', () => {
  it('says the transaction could not load and retries', async () => {
    const onRetry = jest.fn()
    const { user } = renderWithUserEvent(
      <QueueTxDrawer open onClose={jest.fn()} ariaLabel="Transaction details">
        <QueueTxDrawerLoadError onRetry={onRetry} />
      </QueueTxDrawer>,
    )

    expect(screen.getByText("The transaction couldn't load")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalled()
  })
})

describe('QueueTxDrawerContent Notify', () => {
  const withNotify = (notify?: QueueTxNotify): QueueTxDrawerModel => ({
    ...baseModel,
    signatures: {
      ...baseModel.signatures,
      rows: baseModel.signatures.rows.map((row) => (row.status === 'needed' && !row.you ? { ...row, notify } : row)),
    },
  })

  it('turns Notify off and says why when the member has no email', () => {
    renderContent(withNotify({ reason: "Carol has no email in this Workspace, so we can't notify them." }))

    expect(screen.getByRole('button', { name: 'Notify Carol' })).toBeDisabled()
  })

  it('has no Notify for a signer who is not a Workspace member', () => {
    renderContent(withNotify(undefined))

    expect(screen.queryByRole('link', { name: /^Notify/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Notify/ })).not.toBeInTheDocument()
  })
})
