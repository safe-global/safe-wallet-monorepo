import { faker } from '@faker-js/faker'
import type { WorkspaceNoteDto } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'
import { fireEvent, render, screen } from '@/tests/test-utils'
import { hiddenWorkspaceNoteBuilder, workspaceNoteBuilder } from '@/tests/builders/workspaceNote'
import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import {
  MixpanelEventParams,
  PlanSelectionEntryPoint,
  UpgradeFeature,
  UpgradeLocation,
} from '@/services/analytics/mixpanel-events'
import QueueNote from '..'

jest.mock('@/services/analytics', () => ({ ...jest.requireActual('@/services/analytics'), trackEvent: jest.fn() }))

const SPACE_ID = faker.string.uuid()

const renderNote = (
  note: WorkspaceNoteDto | null,
  props: { href?: string; showText?: boolean; publicNote?: string | null } = {},
) => render(<QueueNote note={note} spaceId={SPACE_ID} nonce={7} {...props} />)

describe('QueueNote', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders nothing for a transaction without a note', () => {
    const { container } = renderNote(null)

    expect(container).toBeEmptyDOMElement()
  })

  it('labels the Workspace note as private and the public note as public, in one tooltip', async () => {
    const note = workspaceNoteBuilder().build()

    renderNote(note, { publicNote: 'Monthly payroll' })
    fireEvent.focus(screen.getByTestId('queue-note'))

    expect(await screen.findByText('Private Workspace note')).toBeInTheDocument()
    expect(screen.getByText('Public note')).toBeInTheDocument()
    expect(screen.getByText('Monthly payroll')).toBeInTheDocument()
  })

  it('shows a public note on its own when the Workspace has none', async () => {
    renderNote(null, { publicNote: 'Monthly payroll', showText: true })

    expect(screen.getByTestId('queue-note')).toHaveTextContent('Monthly payroll')
    fireEvent.focus(screen.getByTestId('queue-note'))
    expect(await screen.findByText('Public note')).toBeInTheDocument()
    expect(screen.queryByText('Private Workspace note')).not.toBeInTheDocument()
  })

  it('keeps the public note readable beside a hidden Workspace note', async () => {
    renderNote(hiddenWorkspaceNoteBuilder().build(), { publicNote: 'Monthly payroll' })

    fireEvent.focus(screen.getByTestId('queue-note'))

    expect(await screen.findByText('Private Workspace note hidden')).toBeInTheDocument()
    expect(screen.getByText('Monthly payroll')).toBeInTheDocument()
  })

  it('shows an icon that links to the transaction, without the text', () => {
    const note = workspaceNoteBuilder().build()
    const href = faker.internet.url()

    renderNote(note, { href })

    expect(screen.getByRole('link', { name: 'Note for transaction 7' })).toHaveAttribute('href', href)
    expect(screen.queryByText(note.text ?? '')).not.toBeInTheDocument()
  })

  it('shows the text beside the icon on an extra-wide table', () => {
    const note = workspaceNoteBuilder().build()

    renderNote(note, { showText: true })

    expect(screen.getByTestId('queue-note')).toHaveTextContent(note.text ?? '')
  })

  it.each([
    [
      'the author and the date',
      { author: 'Ada Lovelace', createdAt: '2025-11-11T09:40:00' },
      'By Ada Lovelace · 11 Nov, 09:40',
    ],
    ['"You" for the caller\'s own note', { isMine: true, createdAt: '2025-11-11T09:40:00' }, 'By You · 11 Nov, 09:40'],
    ['only the date once the author has left', { author: null, createdAt: '2025-11-11T09:40:00' }, '11 Nov, 09:40'],
    [
      'only the author when the date cannot be read',
      { author: 'Ada Lovelace', createdAt: 'not a date' },
      'By Ada Lovelace',
    ],
  ])('shows %s in the tooltip byline', async (_name, fields, byline) => {
    renderNote(workspaceNoteBuilder().with(fields).build())

    fireEvent.focus(screen.getByTestId('queue-note'))

    expect(await screen.findByText(byline)).toBeInTheDocument()
  })

  it('shows a lock for a hidden note, never its text, and links to the plans of the Workspace', () => {
    renderNote(hiddenWorkspaceNoteBuilder().build(), { showText: true })

    const link = screen.getByRole('link', { name: 'Hidden note for transaction 7. Upgrade to Pro to read.' })
    expect(link).toHaveAttribute('href', `/spaces/plans?spaceId=${SPACE_ID}`)
    expect(screen.getByTestId('queue-note')).toHaveTextContent('')
  })

  it('tracks the start of plan selection from the lock of a hidden note, without tracking the note as viewed', () => {
    const note = hiddenWorkspaceNoteBuilder().build()
    renderNote(note)

    fireEvent.click(screen.getByRole('link', { name: 'Hidden note for transaction 7. Upgrade to Pro to read.' }))

    expect(trackEvent).toHaveBeenCalledTimes(1)
    expect(trackEvent).toHaveBeenCalledWith(SAFE_PRO_EVENTS.PLAN_SELECTION_STARTED, {
      [MixpanelEventParams.ENTRY_POINT]: PlanSelectionEntryPoint.UPGRADE_PROMPT,
      [MixpanelEventParams.FEATURE]: UpgradeFeature.WORKSPACE_NOTES,
      [MixpanelEventParams.LOCATION]: UpgradeLocation.WORKSPACE_QUEUE_NOTE,
      [MixpanelEventParams.CHAIN_ID]: note.chainId,
      [MixpanelEventParams.WORKSPACE_PRO]: false,
    })
  })
})
