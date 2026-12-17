import { faker } from '@faker-js/faker'
import { http, HttpResponse } from 'msw'
import { GATEWAY_URL } from '@/config/gateway'
import { server } from '@/tests/server'
import { fireEvent, render, screen, waitFor } from '@/tests/test-utils'
import { hiddenWorkspaceNoteBuilder, workspaceNoteBuilder } from '@/tests/builders/workspaceNote'
import { trackEvent } from '@/services/analytics'
import { SAFE_PRO_EVENTS } from '@/services/analytics/events/safe-pro'
import { MixpanelEventParams, UpgradeLocation } from '@/services/analytics/mixpanel-events'
import QueueDrawerNote from '..'

jest.mock('@/services/analytics', () => ({ ...jest.requireActual('@/services/analytics'), trackEvent: jest.fn() }))

const SPACE_ID = faker.string.uuid()
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

describe('QueueDrawerNote', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('shows the Transaction note with its author', () => {
    const note = workspaceNoteBuilder().with({ author: 'Ada Lovelace' }).build()

    render(<QueueDrawerNote note={note} spaceId={SPACE_ID} />)

    expect(screen.getByTestId('tx-note-label')).toHaveTextContent('Transaction note')
    expect(screen.getByTestId('tx-note')).toHaveTextContent(note.text ?? '')
    expect(screen.getByTestId('note-creator')).toHaveTextContent('Ada Lovelace')
  })

  it('hides the note on a plan without notes and links to the plans, tracking the prompt from the drawer', () => {
    const note = hiddenWorkspaceNoteBuilder().build()

    render(<QueueDrawerNote note={note} spaceId={SPACE_ID} />)

    expect(screen.getByTestId('tx-note-hidden')).toHaveTextContent('Note hidden. Upgrade to Pro to read.')
    expect(screen.getByRole('link', { name: 'Upgrade to Pro' })).toHaveAttribute(
      'href',
      `/spaces/plans?spaceId=${SPACE_ID}`,
    )
    expect(trackEvent).toHaveBeenCalledWith(
      SAFE_PRO_EVENTS.UPGRADE_PROMPT_VIEWED,
      expect.objectContaining({ [MixpanelEventParams.LOCATION]: UpgradeLocation.QUEUE_DRAWER_NOTE }),
    )
  })

  it('lets the author delete their note in its first 10 minutes', async () => {
    const note = workspaceNoteBuilder()
      .with({ isMine: true, createdAt: minutesAgo(2) })
      .build()
    const onDelete = jest.fn()
    server.use(
      http.delete(`${GATEWAY_URL}/v1/spaces/${SPACE_ID}/transactions/notes/${note.chainId}/${note.safeTxHash}`, () => {
        onDelete()
        return new HttpResponse(null, { status: 204 })
      }),
    )

    render(<QueueDrawerNote note={note} spaceId={SPACE_ID} />)

    expect(screen.getByTestId('tx-note-delete')).toHaveTextContent('8 min left to delete')
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Delete note' }))
    await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1))
  })

  it.each([
    ['someone else wrote it', { isMine: false, createdAt: minutesAgo(2) }],
    ['the 10 minutes have passed', { isMine: true, createdAt: minutesAgo(11) }],
  ])('offers no delete when %s', (_name, fields) => {
    render(<QueueDrawerNote note={workspaceNoteBuilder().with(fields).build()} spaceId={SPACE_ID} />)

    expect(screen.queryByTestId('tx-note-delete')).not.toBeInTheDocument()
  })
})
