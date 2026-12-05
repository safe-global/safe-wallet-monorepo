import { render, renderWithUserEvent, screen, within } from '@/tests/test-utils'
import QueueTxDrawer, {
  QueueTxDrawerContent,
  QueueTxDrawerLoadError,
  QueueTxDrawerLoading,
  type QueueTxDrawerContentProps,
} from '..'
import {
  baseModel,
  conflictsModel,
  DEFAULT_SECTIONS,
  loadingModel,
  renderStoryParty,
  storySlots,
  TYPE_SECTIONS,
} from '../storyData'
import type { QueueTxDrawerModel, SectionsState } from '../types'
import { TypeSectionKind } from '../variants/types'

const renderContent = (
  model: QueueTxDrawerModel,
  overrides: Partial<QueueTxDrawerContentProps> = {},
  sections: SectionsState = DEFAULT_SECTIONS,
) => {
  const props: QueueTxDrawerContentProps = {
    model,
    slots: {
      typeTag: <span>Send</span>,
      action: <span>Send 2,500 USDC</span>,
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
    'Summary',
    'Conflicts and checks',
    'Security',
    'Batch',
    'Swap order',
    'Contract call',
    'Note',
    'Transaction data',
  ].filter((title) => screen.queryByRole('button', { name: new RegExp(`^${title}`) }))

describe('QueueTxDrawerContent', () => {
  it('shows only the sections a plain transfer has', () => {
    renderContent(baseModel)

    expect(sectionTitles()).toEqual(['Summary', 'Security', 'Transaction data'])
  })

  it('adds conflicts and the note when the transaction has them', () => {
    renderContent(conflictsModel)

    expect(sectionTitles()).toEqual(['Summary', 'Conflicts and checks', 'Security', 'Note', 'Transaction data'])
  })

  it.each([
    [TypeSectionKind.BATCH, 'Batch'],
    [TypeSectionKind.SWAP_ORDER, 'Swap order'],
    [TypeSectionKind.CONTRACT_CALL, 'Contract call'],
  ] as const)('shows the %s section after Security', (kind, title) => {
    renderContent({ ...baseModel, typeSection: TYPE_SECTIONS[kind] })

    expect(sectionTitles()).toEqual(['Summary', 'Security', title, 'Transaction data'])
  })

  it('starts with Summary open and every other section closed', () => {
    renderContent(conflictsModel)

    expect(screen.getByRole('button', { name: /^Summary/ })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Proposed')).toBeVisible()
    expect(screen.queryByText('Monthly payroll for the design contractors.')).not.toBeInTheDocument()
  })

  it('closes Summary too on "Collapse all"', () => {
    renderContent(conflictsModel, {}, { mode: 'collapsed', version: 1 })

    expect(screen.getByRole('button', { name: /^Summary/ })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Proposed')).not.toBeInTheDocument()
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

  it('shows the alerts first', () => {
    renderContent(conflictsModel)

    expect(screen.getByText('Unverified token')).toBeInTheDocument()
  })

  it('offers a retry when the details failed to load', async () => {
    const onRetry = jest.fn()
    const { user } = renderContent({ ...loadingModel, detailsError: { onRetry } })

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(onRetry).toHaveBeenCalled()
  })

  it('says Safenet has no data yet, in place of a result', () => {
    renderContent(baseModel, {}, { mode: 'expanded', version: 1 })

    expect(screen.getByText('Not available yet')).toBeInTheDocument()
  })

  it('puts the main action first and the menu beside it', () => {
    renderContent(baseModel)

    expect(screen.getByRole('button', { name: 'Sign' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More actions' })).toBeInTheDocument()
  })

  it('lists who signed and who still has to', () => {
    renderContent(baseModel)

    expect(screen.getByText('1/2')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Notify' })[0]).toBeDisabled()
  })

  it('copies the transaction link', async () => {
    const { user, props } = renderContent(baseModel)

    await user.click(screen.getByRole('button', { name: 'Copy transaction link' }))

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

  it('sums up the conflicts in their header, and shows a rival nonce bare', () => {
    renderContent(conflictsModel, {}, { mode: 'expanded', version: 1 })

    expect(screen.getByText('Blocked by #40')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Nonce 42' })).toHaveTextContent(/^42$/)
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

  it('shows who created it on one line, with the full address in a tooltip', async () => {
    const { user } = renderContent(baseModel, {}, { mode: 'expanded', version: 1 })

    const creator = () => screen.getByRole('group', { name: /^Alice, 0x295C/ })
    // The first hover sets the tooltip up, the next opens it
    await user.hover(creator())
    await user.unhover(creator())
    await user.hover(creator())

    const tooltip = await screen.findByText('0x295CF4F5cA849D5AeE2bc9588759C669B4a13006', {
      selector: '[data-slot="tooltip-content"] *',
    })
    expect(tooltip).toBeInTheDocument()
  })

  it('shows the footer hint', () => {
    renderContent(baseModel)

    expect(screen.getByText('Yours is the last signature. You can execute right after.')).toBeInTheDocument()
  })

  it('titles the header with what the transaction does, then names the Safe and where it sits', () => {
    renderContent(baseModel)

    const dialog = screen.getByRole('dialog', { name: 'Transaction #42' })
    expect(within(dialog).getByRole('heading', { name: 'Send 2,500 USDC' })).toBeInTheDocument()
    expect(within(dialog).getByText('Treasury · Nonce #42 · Ethereum')).toBeInTheDocument()
    expect(within(dialog).getByText('3 of 3')).toBeInTheDocument()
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
